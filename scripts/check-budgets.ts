/**
 * Holds the fullest factory to the budgets in src/render/budgets.ts: draw calls and triangles
 * from every viewpoint and from places all over the shed, the time our own code takes per frame,
 * memory that has to come back after building and removing, and shaders that were not compiled ahead.
 *
 * It says nothing about the frame rate, which needs a real graphics card.
 *
 *   npm run check:budgets -- --bill window     only lists what each model costs, seen from one viewpoint
 */
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { writeSave } from '../src/sim/index.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { scenarios } from './lib/scenarios.ts';

/** Seconds of play that count from every viewpoint. */
const PLAYS = 6;
/** Places to look from besides the viewpoints. */
const PLACES = 12;
/** How often it times our code before it calls it too slow. */
const LOOKS = 4;

const { values: options } = parseArgs({ options: { bill: { type: 'string' } } });

const failures: string[] = [];

async function main(): Promise<void> {
  const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
  await server.listen();
  const browser = await launchBrowser();
  try {
    // Small, because without a graphics card every pixel costs time. The counts are the same.
    const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
    const problems = collectProblems(page);
    await page.goto(server.resolvedUrls!.local[0]!);
    await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 });
    if (options.bill) await bill(page, 'large', options.bill);
    else {
      const prepared = await page.evaluate(async () => {
        await window.testInterface!.warmUp();
        return window.testInterface!.cost().programs;
      });
      await hold(page, 'large');
      const { programs } = await page.evaluate(() => window.testInterface!.cost());
      if (programs > prepared) failures.push(`${programs - prepared} shaders were compiled only when they were first needed, which stops the picture. See src/render/warm-up.ts`);
      await memory(page);
    }
    failures.push(...problems.map((problem) => `page: ${problem}`));
  } finally {
    await browser.close();
    await server.close();
  }
  for (const failure of failures) console.error(`ERROR ${failure}`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}

async function open(page: Page, name: string): Promise<void> {
  const { start, seconds } = scenarios[name]!;
  const loaded = await page.evaluate(({ save, seconds }) => {
    const game = window.testInterface!;
    game.pause();
    const result = game.load(save);
    game.advanceSeconds(seconds);
    return result;
  }, { save: writeSave(start), seconds });
  if (!loaded.ok) failures.push(`scenario ${name}: ${loaded.reason}`);
}

async function bill(page: Page, name: string, view: string): Promise<void> {
  await open(page, name);
  const { bill: rows, drawCalls, triangles } = await busiest(page, view);
  const shadows = rows.reduce((total, row) => total + row.shadows, 0);
  for (const row of [...rows, { name: `all, from ${view}`, drawCalls, shadows, triangles }]) {
    console.log(`${row.name.padEnd(24)}${String(row.drawCalls).padStart(4)} calls, ${String(row.shadows).padStart(2)} for shadows${row.triangles.toLocaleString('en').padStart(12)} triangles`);
  }
}

/** The frame with the most draw calls while the factory plays: things fall, carts run and coins fly, which a still picture lacks. */
function busiest(page: Page, view: string) {
  return page.evaluate(([view, seconds]) => {
    window.testInterface!.lookFrom(view);
    return window.testInterface!.busiestFrame(seconds);
  }, [view, PLAYS] as const);
}

async function hold(page: Page, name: string): Promise<void> {
  await open(page, name);
  const budgets = await page.evaluate(() => window.testInterface!.budgets());
  const { machines, strips } = scenarios[name]!.start;
  const cells = strips.reduce((sum, { land }) => sum + land.seed.length, 0);

  const worst = { drawCalls: 0, triangles: 0 };
  const see = (from: string, cost: { drawCalls: number; triangles: number }) => {
    for (const part of ['drawCalls', 'triangles'] as const) {
      if (cost[part] > budgets[part]) failures.push(`${name} from ${from}: ${cost[part]} ${part === 'drawCalls' ? 'draw calls' : part}, budget ${budgets[part]}`);
      worst[part] = Math.max(worst[part], cost[part]);
    }
  };
  for (const view of await page.evaluate(() => window.testInterface!.viewpoints())) see(view, await busiest(page, view));

  // Leaves the last viewpoint and wanders all over the works, near and far.
  await page.mouse.move(96, 54);
  await page.keyboard.press('Home');
  for (let i = 0; i < PLACES; i++) {
    await page.mouse.move(16 + ((i * 73) % 160), 12 + ((i * 37) % 84));
    await page.mouse.wheel(0, i % 6 < 3 ? -300 : 300);
    see(`place ${i}`, await page.evaluate(() => {
      window.testInterface!.advanceCamera(0.5);
      return window.testInterface!.cost();
    }));
  }

  // The best of several rounds, because a busy computer can only make our code look slower. If it still looks
  // too slow, the computer may have been busy all along, so wait a little and look again.
  const rounds: { tick: number[]; prepare: number[] }[] = [];
  const best = (part: 'tick' | 'prepare', share: number) => Math.min(...rounds.map((times) => percentile(times[part], share)));
  for (let look = 0; look < LOOKS; look++) {
    if (look > 0) await page.waitForTimeout(3000);
    rounds.push(...await page.evaluate(() => [120, 400, 400, 400].map((frames) => window.testInterface!.timeFrames(frames))));
    if (best('tick', 0.95) <= budgets.tick && best('prepare', 0.95) <= budgets.prepare) break;
  }
  const typical = { tick: best('tick', 0.5), prepare: best('prepare', 0.5) };
  const slow = { tick: best('tick', 0.95), prepare: best('prepare', 0.95) };
  for (const part of ['tick', 'prepare'] as const) {
    if (slow[part] > budgets[part]) failures.push(`${name}: ${part} takes ${slow[part].toFixed(2)} ms, budget ${budgets[part]} ms`);
  }
  console.log(
    `${name}: ${machines.length} machines, ${cells} cells. ` +
      `At most ${worst.drawCalls} draw calls, ${worst.triangles.toLocaleString('en')} triangles. ` +
      `Tick ${typical.tick.toFixed(2)} ms, one in twenty over ${slow.tick.toFixed(2)}. ` +
      `Preparing a frame ${typical.prepare.toFixed(2)} ms, one in twenty over ${slow.prepare.toFixed(2)}.`,
  );
}

/** Building, removing, changing viewpoints and loading must not leave anything behind. */
async function memory(page: Page): Promise<void> {
  await open(page, 'whole');
  const save = writeSave(scenarios['whole']!.start);
  const rounds = await page.evaluate((save) => {
    const game = window.testInterface!;
    const models = game.models();
    const costs = [];
    for (let round = 0; round < 4; round++) {
      game.load(save);
      for (let bay = 0; bay < 8; bay++) game.dispatch({ type: 'place', kind: 'flocker', strip: 'near', run: 'floor', bay });
      game.advanceSeconds(1);
      for (const { id } of game.state().machines) game.dispatch({ type: 'remove', machineId: id });
      for (const { id } of models) game.showModel(id, { turn: 0, tilt: 10, seconds: 0 });
      for (const view of game.viewpoints()) game.lookFrom(view);
      costs.push(game.cost());
    }
    return costs;
  }, save);
  const after = rounds.map(({ geometries, textures, programs }) => ({ geometries, textures, programs }));
  // The first round may still load what later rounds use again.
  const [, second, ...later] = after;
  for (const kind of ['geometries', 'textures', 'programs'] as const) {
    if (later.at(-1)![kind] > second![kind]) {
      failures.push(`${kind} pile up over time: ${after.map((counts) => counts[kind]).join(', ')}`);
    }
  }
  console.log(`After building and removing four times: ${JSON.stringify(after.at(-1))}.`);
}

function percentile(values: readonly number[], share: number): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length * share)]!;
}

await main();
