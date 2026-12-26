/**
 * Takes the pictures in the art bible again, from the running game, and writes them to docs/art/.
 *
 *   node studies/pictures.ts                 all of them
 *   node studies/pictures.ts shed hanging    only these
 *
 * Run it when the look of something in them has changed, open what it wrote, and commit it.
 * docs/art/palette.svg comes from studies/palette.ts, and interface.jpg is `npm run shots:interface -- chosen --size 1440x810`.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import { collectProblems, launchBrowser } from '../scripts/lib/browser.ts';
import { ROOT } from '../scripts/lib/paths.ts';
import { sceneStarts } from '../scripts/lib/scene-starts.ts';
import { scenarios } from '../scripts/lib/scenarios.ts';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { TICKS_PER_SECOND, writeSave } from '../src/sim/index.ts';

type Point = readonly [x: number, y: number, z: number];

/** One look at the running game. */
interface Shot {
  /** A factory from scripts/lib/scenarios.ts, or one of the scripted scenes and how many seconds into it. */
  of: string;
  at?: number;
  /** A viewpoint of the game, or a place of its own in metres. A scene brings its own camera. */
  from?: string | { eye: Point; to: Point; fov: number };
  /** Seconds to play on first, to catch the right moment. */
  later?: number;
}

/** What docs/art-bible.md shows. More than one shot are laid out side by side, `across` in a row. */
interface Picture {
  shots?: readonly Shot[];
  /** Or scenes from studies/pairs.ts, which has what is wrong on purpose. */
  pairs?: readonly string[];
  size?: readonly [width: number, height: number];
  across?: number;
}

const WIDE = [1440, 810] as const;
const film = (of: string, from: number, every: number, count: number): Shot[] =>
  Array.from({ length: count }, (_, i) => ({ of, at: from + i * every }));

const pictures: Readonly<Record<string, Picture>> = {
  thumbnail: { shots: [{ of: 'loop', from: { eye: [50, 33, 47], to: [15, 18.5, 0], fov: 34 } }] },
  carriage: { shots: [{ of: 'loop', from: 'window' }] },
  shed: { shots: [{ of: 'loop', from: 'shed' }] },
  crimper: { shots: [{ of: 'small', from: { eye: [-11.5, 29.6, 12.5], to: [-15.9, 27.7, 0], fov: 34 }, later: 2.8 }] },
  hanging: { shots: [{ of: 'loop', from: { eye: [1.5, 15.8, 13], to: [3.4, 19.9, 0], fov: 31 }, later: 8 }] },
  effects: { shots: film('splice', 7.6, 0.3, 8), size: [480, 270], across: 4 },
  doors: { shots: [{ of: 'ending', at: 53 }] },
  departure: { shots: [{ of: 'ending', at: 64 }] },
  ending: { shots: [{ of: 'ending', at: 77 }] },
  'station-stages': { pairs: ['station'], size: [1440, 230] },
  states: { pairs: ['states'], size: [1260, 600] },
  'right-wrong-land': { pairs: ['land-right', 'land-wrong'], size: [645, 480] },
  'right-wrong-machine': { pairs: ['machine-right', 'machine-wrong'], size: [645, 480] },
  'right-wrong-people': { pairs: ['people-right', 'people-wrong'], size: [645, 480] },
};

/** Twice as large as it ends up in the file, so that edges are smooth. */
const FINER = 2;
const GAP = 10;

/** Loads the game, or goes on in it, and returns what it shows at that moment. */
async function photograph(page: Page, shot: Shot): Promise<string> {
  const scene = sceneStarts[shot.of];
  const scenario = scenarios[shot.of];
  if (!scene && !scenario) throw new Error(`There is no scenario or scene "${shot.of}"`);
  const save = writeSave(scene ? scene.starts['rich']!() : scenario!.start);
  const seconds = scene ? 0 : scenario!.seconds + (shot.later ?? 0);
  const ticks = scene ? Math.round((shot.at ?? 0) * TICKS_PER_SECOND) + 1 : 0;
  return page.evaluate(async ({ save, seconds, ticks, begins, from }) => {
    const game = window.testInterface!;
    game.setDrawing(false);
    game.pause();
    // Ends a scene that is on, or the next one would not take over the camera.
    game.reset();
    const loaded = game.load(save);
    if (!loaded.ok) throw new Error(`${loaded.reason}: ${loaded.detail}`);
    if (seconds) game.advanceSeconds(seconds);
    if (begins) {
      game.advanceCamera(1 / 60);
      const done = game.dispatch(begins);
      if (!done.ok) throw new Error(`${begins.type}: ${done.reason}`);
    }
    // One by one, or a camera that glides would be left behind.
    for (let i = 0; i < ticks; i++) game.advanceTicks(1);
    if (typeof from === 'string') game.lookFrom(from);
    else if (from) {
      // The list of viewpoints is the game's own, so one more place can be hung into it.
      const { viewpoints } = await import(/* @vite-ignore */ `${location.origin}/src/render/viewpoints.ts`) as { viewpoints: Record<string, unknown> };
      const { createPose } = await import(/* @vite-ignore */ `${location.origin}/src/render/camera/pose.ts`) as { createPose: (...pose: unknown[]) => unknown };
      viewpoints['art-bible'] = () => createPose(from.eye, from.to, from.fov);
      game.lookFrom('art-bible');
    }
    game.setDrawing(true);
    game.advanceCamera(1 / 60);
    return document.querySelector<HTMLCanvasElement>('#scene')!.toDataURL('image/png');
  }, { save, seconds, ticks, begins: scene?.begins, from: shot.from });
}

/** Lays the shots out in rows, as one JPEG. */
function layOut(page: Page, shots: string[], [width, height]: readonly [number, number], across: number, gap: number): Promise<string> {
  return page.evaluate(async ({ shots, width, height, across, gap }) => {
    const rows = Math.ceil(shots.length / across);
    const canvas = document.createElement('canvas');
    canvas.width = across * width + (across - 1) * gap;
    canvas.height = rows * height + (rows - 1) * gap;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const [i, shot] of shots.entries()) {
      const image = await createImageBitmap(await (await fetch(shot)).blob());
      context.drawImage(image, (i % across) * (width + gap), Math.floor(i / across) * (height + gap), width, height);
    }
    return canvas.toDataURL('image/jpeg', 0.86).split(',')[1]!;
  }, { shots, width, height, across, gap });
}

const wanted = process.argv.slice(2);
for (const name of wanted) if (!pictures[name]) throw new Error(`There is no picture "${name}". There are: ${Object.keys(pictures).join(', ')}`);

const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await launchBrowser();
try {
  for (const name of wanted.length > 0 ? wanted : Object.keys(pictures)) {
    const { shots = [], pairs = [], size = WIDE, across = 2 } = pictures[name]!;
    const [width, height] = [size[0] * FINER, size[1] * FINER];
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: FINER });
    const problems = collectProblems(page);
    const taken: string[] = [];
    if (pairs.length > 0) {
      await page.goto(`${server.resolvedUrls!.local[0]}studies/pairs.html?size=${width}x${height}`);
      await page.waitForFunction(() => 'ready' in window, null, { timeout: 60_000 });
      for (const pair of pairs) {
        taken.push(await page.evaluate((view) => {
          (window as never as { shoot(view: string): void }).shoot(view);
          return document.querySelector('canvas')!.toDataURL('image/png');
        }, pair));
      }
    } else {
      await page.goto(server.resolvedUrls!.local[0]!);
      await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 60_000 });
      for (const shot of shots) taken.push(await photograph(page, shot));
    }
    const data = Buffer.from(await layOut(page, taken, size, Math.min(across, taken.length), taken.length > 2 ? 4 : GAP), 'base64');
    await writeFile(join(ROOT, 'docs/art', `${name}.jpg`), data);
    console.log(`docs/art/${name}.jpg  ${Math.round(data.length / 1024)} KB`);
    for (const problem of problems) {
      console.error(`ERROR ${name}: ${problem}`);
      process.exitCode = 1;
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
