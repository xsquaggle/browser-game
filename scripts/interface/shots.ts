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
import { createState, stateWith, writeSave } from '../../src/sim/index.ts';
import type { Layout, SimState } from '../../src/sim/index.ts';
import { collectProblems, launchBrowser } from '../lib/browser.ts';
import { ROOT } from '../lib/paths.ts';
import { followLessons, play } from './lessons.ts';
import { underWay } from './playing.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { size: { type: 'string', default: '1600x900' }, out: { type: 'string', default: 'screenshots' } },
});

/** Pages drawn at the same time. Every one of them renders on the processor. */
const AT_ONCE = 2;
/** Milliseconds. One page that draws holds up the start of the other. */
const PATIENCE = 120_000;

interface Scene {
  /** Null for a new game. */
  layout: Layout | null;
  change?: (state: SimState) => void;
  seconds: number;
  /** A named viewpoint. Without one, the player's own camera shows the whole works. */
  view?: string;
  /** The player sits in the carriage, and can leave it. */
  sit?: boolean;
  /** A page of the menu to turn to. */
  page?: PageName;
  act?: (page: Page) => Promise<void>;
  /** Milliseconds into whatever moves on the paper. Without it, all of that has come to rest. */
  moment?: number;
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
  levels: { gearing: 2, boiler: 4, carriage: 2 },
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
const finished: Layout = { ...loop, sectionsPerMinute: 36, stationParts: 6, levels: { gearing: 3, boiler: 4, carriage: 2 } };
/** More machines than the timetable has room for. */
const crowd: Layout = {
  phase: 'loop', sectionsPerMinute: 30, levels: { gearing: 2, boiler: 4, carriage: 2 },
  machines: [
    { kind: 'flocker', run: 'stage', bay: 1 }, { kind: 'planter', run: 'stage', bay: 2, pegs: '11010110' }, { kind: 'weather-loft', run: 'stage', bay: 3, pegs: '00001100' },
    { kind: 'crimper', run: 'floor', bay: 1, pegs: '11001010' }, { kind: 'flocker', run: 'floor', bay: 2 }, { kind: 'flocker', run: 'floor', bay: 3 },
    { kind: 'planter', run: 'floor', bay: 5, pegs: '10110101' }, { kind: 'village-press', run: 'floor', bay: 6, pegs: '01000010' },
    { kind: 'shaker', run: 'return', bay: 2, pegs: '10010001' },
  ],
  mountains: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '10110100' }, { kind: 'flocker', run: 'stage', bay: 1, pegs: '11011110' }],
};
/** The same with fast shafts, and with fittings on some kinds of machine. */
const fittedOut = (...pairs: string[]): Layout => ({
  ...crowd, sectionsPerMinute: 36, levels: { ...crowd.levels, shafts: 1 },
  machines: crowd.machines.map((machine) => ({ ...machine, fitting: pairs[pairs.indexOf(machine.kind) + 1 || pairs.length] ?? null })),
});
const lock = (...kept: string[]) => (state: SimState) => {
  state.unlocked = state.unlocked.filter((id) => kept.includes(id));
};

/** A finished country that nobody built: a letter for each cell, as in a save. */
function country(run: number): SimState['countries'][number] {
  const views = ['CCCCCCCC', 'DDDDDDDD', 'KKCKKCKK', 'LLLLDLLL', 'iiCCiiCi', 'TTDTTDTD', 'SSCSSCCS', 'GGGGGGGG'];
  const land = Array.from({ length: 58 }, (_, i) => views[(i * (run + 2) + ((i * i) >> 3)) % views.length]).join('');
  return { land, cells: 9000 * run };
}

/** Cranks for a while, and drops what the crane holds out into the bay that glows. */
const cranking = (seconds: number, bays: number) => async (page: Page) => {
  await page.evaluate(() => window.testInterface!.setDrawing(false));
  for (let passed = 0; passed < seconds; passed += 2) {
    const target = await page.evaluate(() => {
      const game = window.testInterface!;
      for (let i = 0; i < 10; i++) {
        if (!game.state().locomotive) game.dispatch({ type: 'crank' });
        game.playSeconds(0.2);
      }
      game.advanceCamera(2);
      const next = game.state().machines.length;
      return game.building().tool === 'place' ? game.bays().find(({ run, bay }) => run === 'stage' && bay === next)! : null;
    });
    if (!target || target.bay >= bays) continue;
    await page.mouse.move(target.x, target.y);
    await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
    await page.mouse.click(target.x, target.y);
    await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  }
  await page.evaluate(() => window.testInterface!.setDrawing(true));
};

/** Waits until the works have been run ahead. Each look gives that a few milliseconds, so looks have to be quick. */
async function reckon(page: Page, isDone: () => boolean): Promise<void> {
  await page.evaluate(() => window.testInterface!.setDrawing(false));
  for (let i = 0; i < 1000 && !(await page.evaluate(isDone)); i++) await page.evaluate(() => window.testInterface!.advanceCamera(0.05));
  await page.evaluate(() => window.testInterface!.setDrawing(true));
}

/** Opens a machine at the place of its fitting, waits until every part has been reckoned, and does something. */
const turnOver = (name: string, then: (page: Page) => Promise<void>) => async (page: Page) => {
  await page.locator('.rows .row', { hasText: name }).first().locator('.place').click();
  await reckon(page, () => {
    const gains = [...document.querySelectorAll('.part .change, .feel:not([aria-checked="true"]) .change')];
    return gains.length > 0 && gains.every(({ textContent }) => textContent !== '');
  });
  await then(page);
};

/** A new player does what the conductor writes until this note comes, and then for so many seconds more. */
const taught = (lesson: Parameters<Parameters<typeof followLessons>[2]>[0], seconds: number) => async (page: Page) => {
  await page.evaluate(() => window.testInterface!.setDrawing(false));
  await followLessons(page, 8, async (shown) => shown === lesson);
  await play(page, seconds);
  await page.evaluate(() => window.testInterface!.setDrawing(true));
};

/** Plays on until somebody says something, or cranks until then. */
const untilSaid = (page: Page) => page.evaluate(() => {
  const game = window.testInterface!;
  game.setDrawing(false);
  for (let i = 0; i < 4000 && document.querySelector<HTMLElement>('.says')!.hidden; i++) {
    if (!game.state().locomotive) game.dispatch({ type: 'crank' });
    game.advanceTicks(1);
  }
  game.setDrawing(true);
});

/** Plays on until something is on the page. */
const untilSeen = (what: string) => (page: Page) => page.evaluate((selector) => {
  const game = window.testInterface!;
  game.setDrawing(false);
  for (let i = 0; i < 4000 && !document.querySelector(selector); i++) game.advanceTicks(5);
  game.setDrawing(true);
}, what);

const scenes: Record<string, Scene> = {
  // The first minute, from a new game on.
  'minute-0': { layout: null, seconds: 0, sit: true },
  'minute-1': { layout: null, seconds: 0, sit: true, act: cranking(12, 0) },
  'minute-2': { layout: null, seconds: 0, sit: true, act: cranking(40, 1) },
  'minute-3': { layout: null, seconds: 0, sit: true, act: cranking(75, 2) },
  // The conductor's notes, and the string to what they mean.
  'lesson-crank': { layout: null, seconds: 0, sit: true, act: taught('crank', 1) },
  'lesson-bay': { layout: null, seconds: 0, sit: true, act: taught('crimper', 1) },
  // The arm has just punched the second one.
  'lesson-punch': {
    layout: null,
    seconds: 0,
    sit: true,
    moment: 330,
    act: async (page) => {
      await taught('hills', 1)(page);
      // By now it is over, so it comes once more.
      await page.evaluate(() => {
        const arm = document.querySelector<HTMLElement>('.arm')!;
        arm.classList.remove('reaching');
        void arm.offsetWidth;
        arm.classList.add('reaching');
      });
    },
  },
  'lesson-hill': { layout: null, seconds: 0, sit: true, act: taught('follow', 8) },
  'lesson-window': { layout: null, seconds: 0, sit: true, act: taught('follow', 26) },
  'lesson-peg': { layout: null, seconds: 0, sit: true, act: taught('peg', 1) },
  lessons: { layout: pegs, seconds: 10, page: 'lessons' },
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
  // The label turned over: what the machine carries, and what it could.
  fitting: { layout: late, change: (state) => { state.money = 3_100; }, seconds: 120, act: turnOver('Planter', (page) => page.locator('.feel').nth(2).hover()) },
  unfitted: { layout: late, change: (state) => { state.money = 3_100; }, seconds: 120, act: turnOver('Shepherd', (page) => page.mouse.move(700, 600)) },
  'fitting-poor': { layout: late, change: (state) => { state.money = 0; }, seconds: 3, act: turnOver('Shepherd', (page) => page.locator('.part').nth(1).hover()) },
  fitted: {
    layout: { ...late, machines: late.machines.map((machine) => (machine.kind === 'shepherd' ? { ...machine, fitting: 'feeler', feels: 'flat' } : machine)) },
    change: (state) => { state.money = 300; },
    seconds: 120,
    act: turnOver('Shepherd', async () => {}),
  },
  // Its front, with a line for what it carries.
  carrying: {
    layout: { ...loop, machines: loop.machines.map((machine) => (machine.kind === 'shepherd' ? { ...machine, fitting: 'mallet' } : machine)) },
    change: (state) => { state.money = 48_210; state.unlocked.push('mountain-strip'); },
    seconds: 60,
    act: (page) => page.locator('.rows .row', { hasText: 'Shepherd' }).locator('.stop').click(),
  },
  // One run is fast, and the lever of another one is pointed at.
  shafts: {
    layout: { ...late, levels: { ...late.levels, shafts: 2 }, fast: ['floor'] },
    change: (state) => { state.money = 48_210; },
    seconds: 120,
    act: async (page) => {
      await page.locator('.gear[aria-checked="false"]').first().hover();
      await reckon(page, () => /£/.test(document.querySelector('.line')!.textContent));
    },
  },
  // A later run that began with a shaft from the last one.
  borrowed: {
    layout: early,
    change: (state) => { lock('crimper', 'flocker', 'shepherd')(state); state.levels.shafts = 1; state.money = 31; },
    seconds: 90,
    act: async (page) => {
      await page.locator('.gear').hover();
      await reckon(page, () => document.querySelector('.line')!.textContent!.includes('£'));
    },
  },
  // With a plough, a peg that is out means something else.
  ploughed: {
    layout: { ...loop, machines: loop.machines.map((machine) => (machine.kind === 'crimper' ? { ...machine, fitting: 'plough' } : machine)) },
    change: (state) => { state.money = 900; },
    seconds: 200,
    act: (page) => page.locator('.rows .row', { hasText: 'Crimper' }).locator('.peg').nth(1).hover(),
  },
  // The Company has found something for a Crimper that old land keeps from its work.
  found: { layout: loop, change: (state) => { state.money = 48_210; }, seconds: 200, act: turnOver('Crimper', (page) => page.locator('.part').first().hover()) },
  felted: {
    layout: { ...crowd, mountains: [] },
    change: (state) => { state.money = 48_210; },
    seconds: 200,
    act: turnOver('Shaker', (page) => page.locator('.part').last().hover()),
  },
  // Every shaft and every machine there is, and the most tickets.
  full: {
    layout: { ...crowd, levels: { ...late.levels, shafts: 1 }, fast: ['floor'] },
    change: (state) => { state.money = 90_000; },
    seconds: 60,
    act: (page) => page.locator('.gear[aria-checked="false"]').first().hover(),
  },
  // Under the right end of the works, where the label would hang over the machine.
  'fitting-left': {
    layout: { ...loop, machines: [...loop.machines, { kind: 'weather-loft', run: 'floor', bay: 7, pegs: '10100000', fitting: 'feeler', feels: 'hill' }] },
    change: (state) => { state.money = 48_210; },
    seconds: 150,
    act: turnOver('Weather Loft', (page) => page.locator('.part').nth(1).hover()),
  },
  // The mountains have rows of their own, over the others.
  mountains: {
    layout: {
      phase: 'undercroft', sectionsPerMinute: 24, levels: { gearing: 1, boiler: 4, carriage: 1 },
      machines: [
        { kind: 'crimper', run: 'floor', bay: 0, pegs: '11001100' }, { kind: 'flocker', run: 'floor', bay: 1 }, { kind: 'flocker', run: 'floor', bay: 2 },
        { kind: 'planter', run: 'floor', bay: 6, pegs: '11011101' }, { kind: 'shepherd', run: 'stage', bay: 1, pegs: '10010000' },
      ],
      mountains: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '10110100' }, { kind: 'flocker', run: 'stage', bay: 1, pegs: '11011110' }],
    },
    change: (state) => { state.money = 6_400; },
    seconds: 120,
    act: (page) => page.locator('.row.far .peg').nth(2).hover(),
  },
  // More machines than the timetable has room for.
  many: {
    layout: crowd,
    change: (state) => { state.money = 90_000; },
    seconds: 60,
    act: (page) => page.evaluate(() => document.querySelector('.rows')!.scrollTo(0, 60)),
  },
  late: { layout: late, change: (state) => { state.money = 48_210; }, seconds: 120 },
  // Money enough for the next delivery, which waits for the splice all the same.
  waiting: { layout: late, change: (state) => { state.money = 48_210; state.unlocked = state.unlocked.filter((id) => !['weather-loft', 'shaker'].includes(id)); }, seconds: 60 },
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
  // The night carriage hangs under the return run: its tickets, and its label.
  berth: {
    layout: { ...loop, night: 5, machines: [...loop.machines, { kind: 'shaker', run: 'return', bay: 1, pegs: '10010001' }] },
    change: (state) => { state.money = 6_200; },
    seconds: 130,
    act: (page) => page.locator('.tickets.night .stop').click(),
  },
  'return-ticket': {
    layout: { ...loop, night: 5, machines: [...loop.machines, { kind: 'shaker', run: 'return', bay: 1, pegs: '10010001' }] },
    change: (state) => { state.money = 6_200; },
    seconds: 130,
    act: (page) => page.locator('.tickets.night .slot').nth(2).hover(),
  },
  // It changed on its way home, and again before it came back to the window.
  'new-again': {
    layout: { ...loop, night: 2, machines: [...loop.machines, { kind: 'shaker', run: 'return', bay: 8, pegs: '10101010' }] },
    change: (state) => { state.money = 6_200; },
    seconds: 400,
    act: (page) => page.evaluate(() => {
      const isNew = () => document.querySelector('.line')!.textContent!.includes('new again');
      for (const slot of document.querySelectorAll('.tickets.day .slot')) {
        slot.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
        window.testInterface!.advanceCamera(0.1);
        if (isNew()) return;
      }
    }),
  },
  // What a part would do for both halves of a ticket.
  'night-fitting': {
    layout: { ...loop, night: 5, machines: [...loop.machines, { kind: 'shaker', run: 'return', bay: 1, pegs: '10010001' }] },
    change: (state) => { state.money = 6_200; },
    seconds: 130,
    act: turnOver('Shaker', (page) => page.locator('.part').first().hover()),
  },
  // The land has come round once. A ticket is compared with what the place looked like then.
  'last-lap': {
    layout: loop,
    change: (state) => { state.money = 48_210; },
    seconds: 280,
    act: (page) => page.locator('.tickets.day .slot').nth(4).hover(),
  },
  // The station: just asked for, half built with the next part paid for, and all but the clock.
  goal: { layout: loop, change: (state) => { state.money = 3_100; }, seconds: 60 },
  'goal-ready': { layout: { ...loop, stationParts: 3 }, change: (state) => { state.money = 13_400; }, seconds: 60 },
  // The part has just been paid for, and a string leads to the station on the belt.
  'goal-built': {
    layout: { ...loop, stationParts: 3 },
    change: (state) => { state.money = 13_400; },
    seconds: 60,
    act: async (page) => {
      await page.locator('.goal').click();
      await page.mouse.move(700, 560);
      await page.evaluate(() => window.testInterface!.playSeconds(1));
    },
  },
  'goal-last': {
    layout: { ...loop, night: 5, stationParts: 5, machines: [...loop.machines, { kind: 'shaker', run: 'return', bay: 1, pegs: '10010001' }] },
    change: (state) => { state.money = 9_000; },
    seconds: 130,
  },
  // Faster gears cost a few seconds of fares, and nobody has noticed.
  cheap: { layout: { ...late, levels: { ...late.levels, gearing: 1 }, sectionsPerMinute: 24 }, change: (state) => { state.money = 900; }, seconds: 20, act: untilSeen('.nudge') },
  // The one place in the works where a part would help the most, or a fast shaft.
  scouted: { layout: { ...crowd, sectionsPerMinute: 36 }, change: (state) => { state.money = 2_400; }, seconds: 60, act: untilSeen('.place.found') },
  'scouted-below': { layout: fittedOut('crimper', 'plough'), change: (state) => { state.money = 2_400; }, seconds: 60, act: untilSeen('.beyond .gain:not(:empty)') },
  'scouted-shaft': {
    layout: fittedOut('crimper', 'plough', 'shaker', 'feeler'),
    change: (state) => { state.money = 0; },
    seconds: 60,
    act: async (page) => {
      await untilSeen('.shaft.found')(page);
      await page.locator('.rows').evaluate((rows) => rows.scrollTo(0, rows.scrollHeight));
    },
  },
  // Every machine that there is, and no steam for another.
  steamless: { layout: { ...crowd, levels: { ...crowd.levels, boiler: 3 } }, change: (state) => { state.money = 4_000; }, seconds: 60 },
  stop: { layout: finished, seconds: 100 },
  // The station has to come round first.
  stopping: {
    layout: finished,
    seconds: 100,
    act: (page) => page.evaluate(() => {
      window.testInterface!.dispatch({ type: 'stop' });
      window.testInterface!.playSeconds(6);
    }),
  },
  // Close enough to let go.
  'let-go': {
    layout: finished,
    seconds: 20,
    act: async (page) => {
      await page.evaluate(() => window.testInterface!.dispatch({ type: 'stop' }));
      await untilSeen('.on-its-way:not([hidden])')(page);
      await untilSeen('.order:not([hidden])')(page);
    },
  },
  // The end of a run, after the last scene.
  card: {
    layout: finished,
    seconds: 130,
    act: async (page) => {
      await page.evaluate(() => {
        const game = window.testInterface!;
        game.setDrawing(false);
        game.dispatch({ type: 'stop' });
        for (let i = 0; i < 400 && game.state().arrival !== 'arrived'; i++) game.playSeconds(0.5);
        game.dispatch({ type: 'cut' });
        for (let i = 0; i < 200 && !document.querySelector('.keepsake'); i++) game.playSeconds(1);
        game.setDrawing(true);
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
  hanging: { layout: pegs, seconds: 10, page: 'gallery', act: async (page) => {
    await page.locator('.exhibit', { hasText: 'Mountains' }).or(page.locator('.exhibit', { hasText: 'Tree' })).first().click();
    await page.getByRole('button', { name: 'Hanging' }).click();
  } },
  settings: { layout: pegs, seconds: 10, page: 'settings' },
  credits: { layout: pegs, seconds: 10, page: 'credits' },
  // What passengers say, among them and out in the shed.
  said: { layout: null, seconds: 0, sit: true, act: untilSaid },
  heard: { layout: late, change: (state) => { state.money = 48_210; }, seconds: 20, act: untilSaid },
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
  // Until the game stands still it draws as fast as it can, so it starts out small.
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const problems = collectProblems(page);
  await page.goto(server.resolvedUrls!.local[0]!, { timeout: PATIENCE });
  // A page that cannot start says why at once.
  await Promise.race([
    page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: PATIENCE }),
    page.waitForEvent('pageerror', { timeout: 0 }).then((error) => { throw error; }),
  ]);
  await page.evaluate(() => window.testInterface!.pause());
  await page.setViewportSize({ width, height });
  const state = scene.layout ? underWay(stateWith(scene.layout)) : createState(5);
  scene.change?.(state);
  await page.evaluate(({ save, seconds, view, sit, menu }) => {
    const game = window.testInterface!;
    const loaded = game.load(save);
    if (!loaded.ok) throw new Error(`${loaded.reason}: ${loaded.detail}`);
    if (view) game.lookFrom(view);
    if (sit) game.moveCamera('sit');
    game.playSeconds(seconds);
    game.advanceCamera(2);
    if (menu) game.openMenu(menu);
  }, { save: writeSave(state), seconds: scene.seconds, view: scene.view ?? null, sit: scene.sit ?? false, menu: scene.page ?? null });
  // The papers find their places over a few frames, and the camera makes room for them.
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    window.testInterface!.advanceCamera(2);
  });
  await scene.act?.(page);
  // The interface follows the picture, so what it changes in the picture shows one frame later.
  for (let i = 0; i < 2; i++) await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  // Paper lies still in a picture.
  await page.evaluate((moment) => {
    for (const animation of document.getAnimations()) {
      if (moment !== undefined) animation.pause();
      if (moment !== undefined) animation.currentTime = moment;
      else if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    }
  }, scene.moment);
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
