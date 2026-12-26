/**
 * Measures how fast the game really draws on this computer. Every other script draws without the graphics card, so
 * this is the only one whose times mean anything to a player. It opens a window of Chrome, or of Firefox with FIREFOX_PATH
 * set. Leave the computer alone while it runs, which takes about three minutes.
 *
 *   npm run measure
 *   npm run measure -- --size 2560x1440 --seconds 6
 */
import { parseArgs } from 'node:util';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { writeSave } from '../src/sim/index.ts';
import { collectProblems, launchOnGraphicsCard } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { scenarios } from './lib/scenarios.ts';

const { values: options } = parseArgs({ options: { size: { type: 'string', default: '1920x1080' }, seconds: { type: 'string', default: '4' } } });
const [width = 1920, height = 1080] = options.size.split('x').map(Number);
const SECONDS = Number(options.seconds);
/** Seconds after each change until it counts, in which shaders and buffers reach the graphics card. */
const SETTLES = 1.5;
/** Seconds in which the game finds out how much detail the computer keeps up with. */
const FINDS = 20;
/** The first one comes back at the end, to tell a slow view from a slow first look. */
const VIEWS = ['window', 'shed', 'machine', 'hanging', 'window'];

async function main(): Promise<void> {
  const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
  await server.listen();
  const address = server.resolvedUrls!.local[0]!;
  const problems: string[] = [];
  try {
    // First as it is played, in step with the screen. Then as fast as it goes, which shows what is left.
    for (const free of [false, true]) {
      const browser = await launchOnGraphicsCard(free);
      try {
        console.log(free ? '\nAs fast as it goes' : `${browser.browserType().name()} ${browser.version()}, ${await cardOf(browser)}\n\nAs it is played, in step with the screen`);
        for (const [scale, factories] of [[1, ['small', 'whole', 'large']], [2, ['large']]] as const) {
          const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
          problems.push(...await see(page, address, factories, `${width} x ${height}${scale === 1 ? '' : `, ${scale} times as sharp`}`));
          if (!free && scale === 1) await find(page);
          await page.close();
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    await server.close();
  }
  for (const problem of new Set(problems)) console.log(`The page complained: ${problem}`);
}

/** Looks at each factory from each place, with all of the detail. */
async function see(page: Page, address: string, factories: readonly string[], size: string): Promise<string[]> {
  const problems = collectProblems(page);
  await page.goto(address);
  await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 });
  const steps = await page.evaluate(() => {
    window.testInterface!.setDetail('high');
    return window.testInterface!.warmUp();
  });
  console.log(`  Getting ready while the title is open: ${steps.reduce((sum, step) => sum + step, 0).toFixed(0)} ms in ${steps.length} steps, the longest ${Math.max(...steps).toFixed(0)} ms`);
  for (const name of factories) {
    const { start, seconds } = scenarios[name]!;
    const views = await page.evaluate(({ save, seconds }) => {
      const game = window.testInterface!;
      game.pause();
      game.load(save);
      game.advanceSeconds(seconds);
      game.resume();
      return game.viewpoints();
    }, { save: writeSave(start), seconds });
    for (const view of VIEWS.filter((one) => views.includes(one))) {
      await page.evaluate((from) => window.testInterface!.lookFrom(from), view);
      const seen = await frames(page, SETTLES, SECONDS);
      console.log(`  ${name.padEnd(7)}${view.padEnd(9)}${size.padEnd(36)}${report(seen.times)}. ` +
        `The slowest while it came into view took ${seen.first.toFixed(0)}. Up to ${seen.calls} draw calls`);
    }
  }
  return problems;
}

/** Leaves the choice of the detail to the game, in the last factory seen. */
async function find(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.testInterface!.lookFrom('shed');
    window.testInterface!.setDetail('auto');
  });
  const { times } = await frames(page, FINDS, SECONDS);
  console.log(`  Left to itself, the game settles on ${await page.evaluate(() => window.testInterface!.detail())} detail: ${report(times)}`);
  await page.evaluate(() => window.testInterface!.setDetail('high'));
}

/**
 * Milliseconds between the frames shown, for `lasts` seconds after `settles` seconds, the longest one before that, and the
 * most draw calls that a frame took.
 */
function frames(page: Page, settles: number, lasts: number): Promise<{ times: number[]; first: number; calls: number }> {
  return page.evaluate(({ settles, lasts }) => new Promise<{ times: number[]; first: number; calls: number }>((done) => {
    const times: number[] = [];
    let first = 0;
    let calls = 0;
    let before = performance.now();
    const end = before + settles * 1000;
    const frame = (now: number): void => {
      if (before > end) times.push(now - before);
      else first = Math.max(first, now - before);
      before = now;
      calls = Math.max(calls, window.testInterface!.cost().drawCalls);
      if (now < end + lasts * 1000) requestAnimationFrame(frame);
      else done({ times, first, calls });
    };
    requestAnimationFrame(frame);
  }), { settles, lasts });
}

function report(times: readonly number[]): string {
  const sorted = [...times].sort((a, b) => a - b);
  const at = (share: number) => (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN).toFixed(1);
  const second = (times.length * 1000) / times.reduce((sum, time) => sum + time, 0);
  return `${second.toFixed(0).padStart(5)} frames a second. Typical ${at(0.5)} ms, one in twenty over ${at(0.95)}, one in a hundred over ${at(0.99)}`;
}

/** What draws the pictures, in the browser's own words. */
async function cardOf(browser: Browser): Promise<string> {
  const page = await browser.newPage();
  const card = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const names = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl ? String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : 'without WebGL2';
  });
  await page.close();
  return /swiftshader|llvmpipe|basic render/i.test(card) ? `${card}\nTHIS IS NOT A GRAPHICS CARD, so the times below say nothing.` : card;
}

await main();
