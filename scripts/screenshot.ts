/**
 * Photographs the running game in headless Chrome.
 *
 *   npm run shots                               every viewpoint
 *   npm run shots -- --view shed --scenario large
 *   npm run shots:model -- test-machine         one model on a turntable
 *   npm run shots:model -- all                  every model
 *
 * A model gets one picture per angle, and model-<id>.png with all of them on one sheet.
 *
 * Options: --view <name>, --scenario <name>, --out <folder>, --size <width>x<height>, and
 * --guides for outlines of the carriage and of what the camera keeps out of.
 *
 * Fails, with the reason, if a frame is blank, shows only the backdrop, differs from
 * what the game rendered or is over budget, or if the page reported any problem.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import { manifest } from '../src/content/manifest.ts';
import type { FrameReport } from '../src/dev/inspect.ts';
import type { TurntablePose } from '../src/render/index.ts';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { writeSave } from '../src/sim/index.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { scenarios } from './lib/scenarios.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    model: { type: 'boolean', default: false },
    view: { type: 'string' },
    scenario: { type: 'string', default: 'small' },
    out: { type: 'string', default: 'screenshots' },
    size: { type: 'string', default: '1280x720' },
    guides: { type: 'boolean', default: false },
  },
});

const TURNS = [0, 90, 180, 270];
const TILTS = { side: 12, high: 50 };
/**
 * Below this share of the frame, whatever is there is too small to be the subject. A machine that only hangs casts
 * no shadow on the floor, and much of it is air. So is much of a fixture, such as a ring or a trestle. What a fallen
 * thing leaves is a hole, flat on the ground, and that of a sheep is four small feet.
 */
const MIN_COVERAGE = { world: 0.01, model: 0.04, airy: 0.006, hole: 0.004 };

const failures: string[] = [];

async function main(): Promise<void> {
  const [width, height] = options.size.split('x').map(Number);
  if (!width || !height) throw new Error('--size looks like 1280x720');
  const scenario = scenarios[options.scenario];
  if (!scenario) throw new Error(`No scenario "${options.scenario}". There are: ${Object.keys(scenarios).join(', ')}`);
  const out = join(ROOT, options.out);
  await mkdir(out, { recursive: true });

  const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
  await server.listen();
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    const problems = collectProblems(page);
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error('The development server has no address');
    await page.goto(url);
    await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 }).catch(() => {
      throw new Error(`The game did not start.\n  ${problems.join('\n  ')}`);
    });

    // Only the scene. scripts/interface/shots.ts takes the pictures with the interface in them.
    await page.addStyleTag({ content: '#interface { display: none }' });

    if (options.model) await photographModels(page, out, positionals);
    else await photographWorld(page, out);
    failures.push(...problems.map((problem) => `page: ${problem}`));
  } finally {
    await browser.close();
    await server.close();
  }

  for (const failure of failures) console.error(`ERROR ${failure}`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}

async function photographWorld(page: Page, out: string): Promise<void> {
  const { start, seconds } = scenarios[options.scenario]!;
  const refused = await page.evaluate(({ save, seconds }) => {
    const game = window.testInterface!;
    game.pause();
    const loaded = game.load(save);
    game.advanceSeconds(seconds);
    return loaded.ok ? null : `${loaded.reason}: ${loaded.detail}`;
  }, { save: writeSave(start), seconds });
  if (refused) failures.push(`scenario ${options.scenario}: ${refused}`);

  const names = await page.evaluate(() => window.testInterface!.viewpoints());
  if (options.view !== undefined && !names.includes(options.view)) {
    throw new Error(`No viewpoint "${options.view}", or nothing to see from it yet. There are: ${names.join(', ')}`);
  }
  if (options.guides) await page.evaluate(() => window.testInterface!.showGuides(true));
  for (const name of options.view === undefined ? names : [options.view]) {
    await page.evaluate((view) => window.testInterface!.lookFrom(view), name);
    await photograph(page, join(out, `view-${name}-${options.scenario}.png`), MIN_COVERAGE.world);
  }
}

async function photographModels(page: Page, out: string, wanted: string[]): Promise<void> {
  const ids = await page.evaluate(() => window.testInterface!.models().map(({ id }) => id));
  const classes = await page.evaluate(() => Object.fromEntries(window.testInterface!.models().map((m) => [m.id, m.class])));
  const chosen = wanted.length === 0 || wanted.includes('all') ? ids : wanted;
  for (const id of chosen) {
    if (!ids.includes(id)) throw new Error(`No model "${id}". There are: ${ids.join(', ')}`);
    const sheet: string[] = [];
    for (const [name, pose] of modelPoses(id, classes[id]!)) {
      await page.evaluate(({ id, pose }) => window.testInterface!.showModel(id, pose), { id, pose });
      const kind = id.startsWith('torn-') ? 'hole' : classes[id] === 'fixture' || classes[id] === 'fitting' || onlyHangs(id) ? 'airy' : 'model';
      const least = MIN_COVERAGE[kind];
      sheet.push(await photograph(page, join(out, `model-${id}-${name}.png`), least, true));
    }
    const file = join(out, `model-${id}.png`);
    await writeFile(file, Buffer.from(await contactSheet(page, sheet), 'base64'));
    console.log(`${relative(ROOT, file)}  all of the above on one sheet`);
  }
}

/** Each picture is another moment, a quarter of a cell on, so that together they show the motion. */
function modelPoses(id: string, modelClass: string): [name: string, pose: TurntablePose][] {
  const poses: [string, TurntablePose][] = [];
  for (const [height, tilt] of Object.entries(TILTS)) {
    for (const turn of TURNS) poses.push([`${height}-${turn}`, { turn, tilt, seconds: poses.length / 32 }]);
  }
  // Machines hang from the strip on half of its way, and so does all scenery.
  if (modelClass !== 'fixture') {
    for (const turn of [0, 270]) poses.push([`hanging-${turn}`, { turn, tilt: -20, seconds: 0, hanging: true }]);
  }
  if (modelClass === 'scenery') {
    for (const turn of [0, 270]) poses.push([`far-${turn}`, { turn, tilt: TILTS.side, seconds: 0, far: true }]);
  }
  // And in the game's other light, backstage, where most scenery hangs in the moonlight.
  const hanging = modelClass === 'scenery';
  for (const turn of [0, 270]) poses.push([`night-${turn}`, { turn, tilt: hanging ? -20 : TILTS.side, seconds: 0.2, light: 'night', hanging }]);

  if (onlyHangs(id)) for (const [, pose] of poses) pose.hanging = true;
  return poses;
}

/** The Shaker works on hanging land alone. Nobody ever sees it upright. */
function onlyHangs(id: string): boolean {
  const design = manifest.find((entry) => entry.model === id)?.design;
  return !!design && 'worksOnRuns' in design && String(design['worksOnRuns']) === 'hanging';
}

/** Puts the middle square of each picture side by side. Runs in the page, which can handle images. */
function contactSheet(page: Page, pictures: string[]): Promise<string> {
  return page.evaluate(async (data) => {
    const bitmaps = await Promise.all(
      data.map(async (text) => createImageBitmap(await (await fetch(`data:image/png;base64,${text}`)).blob())),
    );
    const size = 440;
    const columns = 4;
    const canvas = document.createElement('canvas');
    canvas.width = size * columns;
    canvas.height = size * Math.ceil(bitmaps.length / columns);
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    for (const [i, bitmap] of bitmaps.entries()) {
      const square = Math.min(bitmap.width, bitmap.height);
      const [left, top] = [(bitmap.width - square) / 2, (bitmap.height - square) / 2];
      context.drawImage(bitmap, left, top, square, square, (i % columns) * size, Math.floor(i / columns) * size, size, size);
    }
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, pictures);
}

/** Returns the picture as base64, after writing it to the file. */
async function photograph(page: Page, file: string, minCoverage: number, mustFit = false): Promise<string> {
  const report = await page.evaluate(() => window.testInterface!.inspectFrame());
  // Two frames, so that the browser has put the last render on screen.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const image = await page.locator('#scene').screenshot();
  await writeFile(file, image);
  const saved = await page.evaluate((data) => window.testInterface!.thumbnailOfPng(data), image.toString('base64'));
  const budgets = await page.evaluate(() => window.testInterface!.budgets());

  const name = relative(ROOT, file);
  const fail = (reason: string) => failures.push(`${name}: ${reason}`);
  if (report.colors < 2) fail('blank canvas, every pixel is the same color');
  else if (report.coverage < minCoverage) fail(`only backdrop, the content covers ${percent(report.coverage)} of the frame`);
  if (mustFit && report.touchesEdge) fail('the model is cut off by the edge of the frame');
  const match = similarity(report.thumbnail, saved);
  if (match < 0.8) fail(`the saved image matches only ${percent(match)} of what the game rendered`);
  if (report.drawCalls > budgets.drawCalls) fail(`${report.drawCalls} draw calls, budget ${budgets.drawCalls}`);
  if (report.triangles > budgets.triangles) fail(`${report.triangles} triangles, budget ${budgets.triangles}`);

  console.log(
    `${name}  content ${percent(report.coverage)}, ${report.colors} colors, ` +
      `${report.drawCalls} draw calls, ${report.triangles.toLocaleString('en')} triangles`,
  );
  return image.toString('base64');
}

/** The share of thumbnail cells that agree. Interface drawn over the canvas costs a few. */
function similarity(a: FrameReport['thumbnail'], b: FrameReport['thumbnail']): number {
  const agreeing = a.cells.filter((cell, i) => cell.every((value, c) => Math.abs(value - (b.cells[i]?.[c] ?? -99)) < 12));
  return agreeing.length / a.cells.length;
}

function percent(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

await main();
