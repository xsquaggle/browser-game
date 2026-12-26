/**
 * Photographs a big moment as a strip of pictures through time.
 *
 *   npm run shots:scene -- ending                      the whole scene, with a rich land
 *   npm run shots:scene -- ending --land poor --from 34 --to 60 --every 2
 *   npm run shots:scene -- ending --at 9.5,75 --size 1920x1080 --out screenshots
 *
 * Every picture is one moment of the running game, worked out from its ticks. The strip is
 * scene-<name>-<land>.jpg. With --at or --single, each picture is also a file of its own. --calm plays
 * the version for players who asked for less motion, and --seated begins in the carriage.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { TICKS_PER_SECOND, writeSave } from '../src/sim/index.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { sceneStarts } from './lib/scene-starts.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    land: { type: 'string', default: 'rich' },
    from: { type: 'string' },
    to: { type: 'string' },
    every: { type: 'string' },
    at: { type: 'string' },
    single: { type: 'boolean', default: false },
    calm: { type: 'boolean', default: false },
    seated: { type: 'boolean', default: false },
    out: { type: 'string', default: 'screenshots' },
    size: { type: 'string', default: '960x540' },
    columns: { type: 'string', default: '4' },
    name: { type: 'string' },
  },
});

const name = positionals[0] ?? 'ending';
const scene = sceneStarts[name];
if (!scene) throw new Error(`No scene "${name}". There are: ${Object.keys(sceneStarts).join(', ')}`);
const start = scene.starts[options.land];
if (!start) throw new Error(`No land "${options.land}". There are: ${Object.keys(scene.starts).join(', ')}`);

const [width, height] = options.size.split('x').map(Number) as [number, number];
const from = Number(options.from ?? 0), to = Number(options.to ?? scene.seconds), every = Number(options.every ?? scene.every);
const times = options.at?.split(',').map(Number) ?? Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);
const out = join(ROOT, options.out);
const file = join(out, `scene-${name}-${options.name ?? options.land}`);

await mkdir(out, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: options.calm ? 'reduce' : 'no-preference' });
  const problems = collectProblems(page);
  await page.goto(server.resolvedUrls!.local[0]!);
  await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 });
  await page.evaluate((save) => {
    const game = window.testInterface!;
    game.pause();
    const loaded = game.load(save);
    if (!loaded.ok) throw new Error(`${loaded.reason}: ${loaded.detail}`);
  }, writeSave(start()));
  // The papers are measured when the browser shows a frame, and the camera then makes room for them. Until
  // that is over the view moves by itself, which looked like a fault of the scene.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(async () => {
      await new Promise((shown) => requestAnimationFrame(() => requestAnimationFrame(shown)));
      window.testInterface!.advanceCamera(1);
    });
  }
  if (options.seated) {
    await page.evaluate(() => {
      window.testInterface!.moveCamera('sit');
      window.testInterface!.advanceCamera(4);
    });
  }
  if (scene.begins) {
    await page.evaluate((command) => {
      const game = window.testInterface!;
      // The scene has to see how it was before.
      game.advanceCamera(1 / 60);
      const done = game.dispatch(command);
      if (!done.ok) throw new Error(`${command.type}: ${done.reason}`);
      game.advanceTicks(1);
    }, scene.begins);
  }

  const pictures: string[] = [];
  let ticks = scene.begins ? 1 : 0;
  let most = { drawCalls: 0, triangles: 0 };
  for (const t of times) {
    const goal = Math.round(t * TICKS_PER_SECOND) + 1;
    const { picture, cost } = await page.evaluate(async ({ ticks, single }) => {
      const game = window.testInterface!;
      // One by one, or a camera that glides would be left behind.
      game.setDrawing(false);
      for (let i = 0; i < ticks; i++) game.advanceTicks(1);
      game.setDrawing(true);
      // Once more, for whatever follows the camera a frame later.
      game.advanceCamera(1 / 60);
      const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
      return { picture: canvas.toDataURL('image/jpeg', single ? 0.95 : 0.9), cost: game.cost() };
    }, { ticks: goal - ticks, single: options.single || options.at !== undefined });
    ticks = goal;
    pictures.push(picture);
    if (options.single || options.at) await writeFile(`${file}-${t}.jpg`, Buffer.from(picture.split(',')[1]!, 'base64'));
    most = { drawCalls: Math.max(most.drawCalls, cost.drawCalls), triangles: Math.max(most.triangles, cost.triangles) };
    console.log(`${t.toFixed(1).padStart(6)} s  ${cost.drawCalls} draw calls, ${cost.triangles.toLocaleString('en')} triangles`);
  }

  const sheet = await page.evaluate(async ({ pictures, times, columns }) => {
    const images = await Promise.all(pictures.map(async (data) => createImageBitmap(await (await fetch(data)).blob())));
    const { width, height } = images[0]!;
    const wide = Math.min(width, 640), tall = Math.round((wide * height) / width);
    const canvas = document.createElement('canvas');
    canvas.width = wide * columns;
    canvas.height = tall * Math.ceil(images.length / columns);
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.font = '20px sans-serif';
    for (const [i, image] of images.entries()) {
      const [x, y] = [(i % columns) * wide, Math.floor(i / columns) * tall];
      context.drawImage(image, x, y, wide, tall);
      context.fillStyle = '#000a';
      context.fillRect(x, y, 66, 26);
      context.fillStyle = '#fff';
      context.fillText(times[i]!.toFixed(1), x + 8, y + 20);
    }
    return canvas.toDataURL('image/jpeg', 0.88).split(',')[1]!;
  }, { pictures, times, columns: Number(options.columns) });
  await writeFile(`${file}.jpg`, Buffer.from(sheet, 'base64'));
  console.log(`${relative(ROOT, `${file}.jpg`)}  ${times.length} moments, at most ${most.drawCalls} draw calls and ${most.triangles.toLocaleString('en')} triangles`);
  for (const problem of problems) console.error(`ERROR page: ${problem}`);
  process.exitCode = problems.length > 0 ? 1 : 0;
} finally {
  await browser.close();
  await server.close();
}
