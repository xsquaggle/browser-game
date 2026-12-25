/**
 * Photographs the interface over the running game, in the states a player meets.
 *
 *   node scripts/interface/shots.ts                 every state
 *   node scripts/interface/shots.ts early pegs      only these
 *
 * Options: --size <width>x<height>, --out <folder>
 */
import { mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import type {} from '../../src/dev/test-interface.ts';
import type { PageName } from '../../src/interface/index.ts';
import { stateWith, writeSave } from '../../src/sim/index.ts';
import type { Layout, SimState } from '../../src/sim/index.ts';
import { collectProblems, launchBrowser } from '../lib/browser.ts';
import { ROOT } from '../lib/paths.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { size: { type: 'string', default: '1600x900' }, out: { type: 'string', default: 'screenshots' } },
});

/** Pages drawn at the same time. Every one of them renders on the processor. */
const AT_ONCE = 3;

interface Scene {
  layout: Layout;
  change?: (state: SimState) => void;
  seconds: number;
  /** A named viewpoint. Without one, the player's own camera shows the whole works. */
  view?: string;
  /** A page of the menu to turn to. */
  page?: PageName;
  act?: (page: Page) => Promise<void>;
}

const early: Layout = {
  phase: 'stage',
  sectionsPerMinute: 12,
  levels: {},
  machines: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '11010010' }, { kind: 'flocker', run: 'stage', bay: 1 }],
};
const pegs: Layout = {
  phase: 'stage',
  sectionsPerMinute: 18,
  levels: { gearing: 1, boiler: 2, carriage: 1 },
  machines: [...early.machines, { kind: 'planter', run: 'stage', bay: 3, pegs: '01101110' }],
};
const late: Layout = {
  phase: 'undercroft',
  sectionsPerMinute: 28,
  levels: { gearing: 2, boiler: 5, carriage: 2, oil: 1 },
  machines: [
    { kind: 'crimper', run: 'floor', bay: 0, pegs: '10101100' },
    { kind: 'flocker', run: 'floor', bay: 1 },
    { kind: 'flocker', run: 'floor', bay: 2 },
    { kind: 'village-press', run: 'floor', bay: 3, pegs: '00010001' },
    { kind: 'planter', run: 'floor', bay: 5, pegs: '01100110' },
    { kind: 'planter', run: 'floor', bay: 6, pegs: '01100110' },
    { kind: 'shepherd', run: 'stage', bay: 1, pegs: '11001000' },
  ],
};
const loop: Layout = {
  ...late,
  phase: 'loop',
  machines: [...late.machines, { kind: 'weather-loft', run: 'stage', bay: 3, pegs: '00001100' }],
};
/** Every part of the station is built, and there is somewhere to stop. */
const finished: Layout = { ...loop, sectionsPerMinute: 36, stationParts: 6, levels: { gearing: 3, boiler: 5, carriage: 2, oil: 1, paste: 1 } };
const lock = (...kept: string[]) => (state: SimState) => {
  state.unlocked = state.unlocked.filter((id) => kept.includes(id));
};

/** A finished country that nobody built: a letter for each cell, as in a save. */
function country(run: number): SimState['countries'][number] {
  const views = ['CCCCCCCC', 'DDDDDDDD', 'KKCKKCKK', 'LLLLDLLL', 'iiCCiiCi', 'TTDTTDTD', 'SSCSSCCS', 'GGGGGGGG'];
  const land = Array.from({ length: 58 }, (_, i) => views[(i * (run + 2) + ((i * i) >> 3)) % views.length]).join('');
  return { land, cells: 9000 * run };
}

const scenes: Record<string, Scene> = {
  early: { layout: early, change: (state) => { lock('crimper', 'flocker')(state); state.money = 31; }, seconds: 90 },
  // Four machines hold all the steam there is, and the next boiler can be paid for.
  steam: {
    layout: { ...pegs, levels: { gearing: 1 }, machines: [...pegs.machines, { kind: 'shepherd', run: 'stage', bay: 2, pegs: '10001000' }] },
    change: (state) => { lock('crimper', 'flocker', 'shepherd', 'planter', 'peg-drums')(state); state.money = 460; },
    seconds: 45,
  },
  pegs: { layout: pegs, change: (state) => { lock('crimper', 'flocker', 'shepherd', 'planter', 'peg-drums')(state); state.money = 640; }, seconds: 90 },
  chosen: {
    layout: pegs,
    change: (state) => { lock('crimper', 'flocker', 'shepherd', 'planter', 'peg-drums')(state); state.money = 640; },
    seconds: 90,
    act: async (page) => {
      await page.locator('.rows .stop').nth(2).click();
      await page.locator('.rows .row').nth(2).locator('.peg').nth(4).hover();
    },
  },
  late: { layout: late, change: (state) => { state.money = 48_210; }, seconds: 120 },
  // People wait on the platform, and the Company says so.
  notice: {
    layout: { ...pegs, levels: { boiler: 2 }, sectionsPerMinute: 12 },
    change: (state) => { lock('crimper', 'flocker', 'shepherd', 'planter', 'peg-drums')(state); state.money = 300; },
    seconds: 9,
  },
  // Once round the loop, passengers know the land.
  lap: {
    layout: loop,
    change: (state) => { state.money = 48_210; },
    seconds: 280,
  },
  stop: { layout: finished, seconds: 100 },
  // Close enough to let go.
  'let-go': {
    layout: finished,
    seconds: 20,
    act: (page) => page.evaluate(() => {
      const game = window.testInterface!;
      game.dispatch({ type: 'stop' });
      game.playSeconds(1);
      for (let i = 0; i < 400 && !document.querySelector('.order:not([hidden])'); i++) game.playSeconds(0.5);
    }),
  },
  // The end of a run, with nobody to play the last scene.
  card: {
    layout: finished,
    seconds: 130,
    act: async (page) => {
      await page.evaluate(() => {
        const game = window.testInterface!;
        game.dispatch({ type: 'stop' });
        for (let i = 0; i < 400 && game.state().arrival !== 'arrived'; i++) game.playSeconds(0.5);
        game.dispatch({ type: 'cut' });
        game.playSeconds(13);
      });
      await page.evaluate(() => document.querySelectorAll<HTMLElement>('.keepsake')[1]!.click());
    },
  },
  map: { layout: pegs, change: (state) => { state.countries = [country(1), country(2), country(3)]; }, seconds: 30, view: 'window', page: 'title' },
  title: { layout: pegs, change: (state) => { state.money = 640; }, seconds: 90, view: 'window', page: 'title' },
  letter: { layout: pegs, seconds: 60, view: 'window', page: 'title', act: (page) => page.locator('.entry').last().click() },
  postcards: { layout: late, seconds: 120, page: 'postcards', act: (page) => page.locator('.postcard:not(.missing)').nth(1).click() },
  gallery: { layout: pegs, seconds: 10, page: 'gallery' },
  night: { layout: pegs, seconds: 10, page: 'gallery', act: async (page) => {
    await page.locator('.exhibit').first().click();
    await page.getByRole('button', { name: 'By night' }).click();
  } },
  settings: { layout: pegs, seconds: 10, page: 'settings' },
  credits: { layout: pegs, seconds: 10, page: 'credits' },
  window: { layout: pegs, change: (state) => { state.money = 640; }, seconds: 90, view: 'window' },
};

const [width, height] = options.size.split('x').map(Number) as [number, number];
const out = join(ROOT, options.out);
await mkdir(out, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await launchBrowser();
const failures: string[] = [];

/** Each state gets a page of its own, so that nothing is left over from the one before. */
async function shoot(name: string): Promise<void> {
  const scene = scenes[name];
  if (!scene) throw new Error(`No state "${name}". There are: ${Object.keys(scenes).join(', ')}`);
  const page = await browser.newPage({ viewport: { width, height } });
  const problems = collectProblems(page);
  await page.goto(server.resolvedUrls!.local[0]!);
  // A page that cannot start says why at once.
  await Promise.race([
    page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 }),
    page.waitForEvent('pageerror', { timeout: 0 }).then((error) => { throw error; }),
  ]);
  const state = stateWith(scene.layout);
  scene.change?.(state);
  await page.evaluate(({ save, seconds, view, menu }) => {
    const game = window.testInterface!;
    game.pause();
    const loaded = game.load(save);
    if (!loaded.ok) throw new Error(`${loaded.reason}: ${loaded.detail}`);
    if (view) game.lookFrom(view);
    game.playSeconds(seconds);
    game.advanceCamera(2);
    if (menu) game.openMenu(menu);
  }, { save: writeSave(state), seconds: scene.seconds, view: scene.view ?? null, menu: scene.page ?? null });
  await scene.act?.(page);
  await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  // Paper lies still in a picture.
  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()));
  const file = join(out, `interface-${name}-${options.size}.png`);
  await page.screenshot({ path: file });
  console.log(relative(ROOT, file));
  failures.push(...problems.map((problem) => `${name}: ${problem}`));
  await page.close();
}

try {
  const waiting = positionals.length > 0 ? [...positionals] : Object.keys(scenes);
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) await shoot(name);
  }));
} finally {
  await browser.close();
  await server.close();
}
for (const failure of failures) console.error(`ERROR ${failure}`);
process.exitCode = failures.length > 0 ? 1 : 0;
