/**
 * Photographs the running game in headless Chrome.
 *
 *   npm run shots                               every viewpoint
 *   npm run shots -- --view shed --scenario large
 *   npm run shots:model -- test-machine         one model on a turntable
 *   npm run shots:model -- all                  every model
 *
 * Options: --view <name>, --scenario <name>, --out <folder>, --size <width>x<height>
 *
 * Fails, with the reason, if a frame is blank, shows only the backdrop, differs from
 * what the game rendered or is over budget, or if the page reported any problem.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import type { FrameReport } from '../src/dev/inspect.ts';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { writeSave } from '../src/sim/index.ts';
import { collectProblems, launchChrome } from './lib/browser.ts';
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
  },
});

const TURNS = [0, 90, 180, 270];
/** Every model is judged in both of the game's lights. */
const ANGLES = [
  { name: 'side', tilt: 12, light: 'day' },
  { name: 'high', tilt: 50, light: 'day' },
  { name: 'night', tilt: 20, light: 'night' },
] as const;
/** Below this share of the frame, whatever is there is too small to be the subject. */
const MIN_COVERAGE = { world: 0.01, model: 0.04 };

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
  const browser = await launchChrome();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    const problems = collectProblems(page);
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error('The development server has no address');
    await page.goto(url);
    await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 }).catch(() => {
      throw new Error(`The game did not start.\n  ${problems.join('\n  ')}`);
    });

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
  const names = await page.evaluate(() => window.testInterface!.viewpoints());
  if (options.view !== undefined && !names.includes(options.view)) {
    throw new Error(`No viewpoint "${options.view}". There are: ${names.join(', ')}`);
  }

  const { start, commands, seconds } = scenarios[options.scenario]!;
  const refused = await page.evaluate(({ save, commands, seconds }) => {
    const game = window.testInterface!;
    game.pause();
    const loaded = game.load(save);
    if (!loaded.ok) return [`the starting state is ${loaded.reason}: ${loaded.detail}`];
    const results = commands.map((command) => game.dispatch(command));
    game.advanceSeconds(seconds);
    return results.flatMap((result) => (result.ok ? [] : [result.reason]));
  }, { save: writeSave(start), commands, seconds });
  if (refused.length > 0) failures.push(`scenario ${options.scenario}: ${refused.length} refused, first: ${refused[0]}`);

  for (const name of options.view === undefined ? names : [options.view]) {
    await page.evaluate((view) => window.testInterface!.lookFrom(view), name);
    await photograph(page, join(out, `view-${name}-${options.scenario}.png`), MIN_COVERAGE.world);
  }
}

async function photographModels(page: Page, out: string, wanted: string[]): Promise<void> {
  const ids = await page.evaluate(() => window.testInterface!.models());
  const chosen = wanted.length === 0 || wanted.includes('all') ? ids : wanted;
  for (const id of chosen) {
    if (!ids.includes(id)) throw new Error(`No model "${id}". There are: ${ids.join(', ')}`);
    for (const { name, tilt, light } of ANGLES) {
      for (const turn of TURNS) {
        // Each picture is a different moment, so that together they show the motion too.
        const seconds = turn / 1000;
        const animation = { time: seconds, travel: seconds * 4, sinceStrike: seconds, charge: 1, phase: 0 };
        await page.evaluate(({ id, pose }) => window.testInterface!.showModel(id, pose), {
          id,
          pose: { turn, tilt, animation, light },
        });
        await photograph(page, join(out, `model-${id}-${name}-${turn}.png`), MIN_COVERAGE.model, true);
      }
    }
  }
}

async function photograph(page: Page, file: string, minCoverage: number, mustFit = false): Promise<void> {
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
