/**
 * Plays, closes the browser and comes back, in a real Chrome. Also tries damaged and
 * newer saves, two tabs, and a browser that blocks storage. Exits with 1 on a failure.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { BrowserContext, Page } from 'playwright-core';
import { createServer } from 'vite';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { STATE_VERSION, hashState, readSave, stateWith, writeSave } from '../src/sim/index.ts';
import type { SimState } from '../src/sim/index.ts';
import { KEYS } from '../src/storage/save-store.ts';
import { collectProblems, launchChromeProfile } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';

const failures: string[] = [];
function expect(what: string, holds: boolean, detail?: unknown): void {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(detail === undefined ? what : `${what}: ${JSON.stringify(detail)}`);
}

/** Something to lose. A new game is empty. */
const factory = stateWith({
  phase: 'stage',
  sectionsPerMinute: 10,
  machines: [{ kind: 'crimper', run: 'stage', bay: 0 }, { kind: 'flocker', run: 'stage', bay: 1 }],
});

const shots = join(ROOT, 'screenshots');
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'saving-'));
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
let context = await launchChromeProfile(profile);

try {
  // Close the whole browser. A closing tab gets very little time, so what counts is what the
  // game has stored by itself by then.
  let page = await openGame(context);
  const moved = await page.evaluate((save) => {
    window.testInterface!.load(save);
    return window.testInterface!.dispatch({ type: 'move', machineId: 2, strip: 'near', run: 'stage', bay: 3 });
  }, writeSave(factory));
  const saved = await page.waitForFunction(
    (key) => /"bay":3\b/.test(localStorage.getItem(key) ?? ''),
    KEYS.current,
    { timeout: 15_000 },
  ).then(() => true, () => false);
  expect('it saves by itself while playing', moved.ok && saved);
  const older = await storedTick(page);
  await page.close();
  await context.close();
  context = await launchChromeProfile(profile);
  page = await openGame(context);
  expect('the game survives closing the tab and the browser', (await tickOnOpening(page)) >= older);
  const machines = await page.evaluate(() => window.testInterface!.state().machines.map((m) => `${m.kind} ${m.bay}`));
  expect('and goes on from there', machines.includes('flocker 3'), machines);

  // Reload.
  const before = await page.evaluate(() => {
    window.testInterface!.pause();
    window.testInterface!.advanceSeconds(10);
    return window.testInterface!.hash();
  });
  await page.reload();
  await ready(page);
  const found = await foundOnOpening(page);
  expect('a reload loses nothing, not even the last second', found !== null && hashState(found) === before);

  // Hidden for a while and then closed, without being shown again in between.
  const hiddenAt = await page.evaluate((key) => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    return Number.parseInt(localStorage.getItem(key) ?? '');
  }, KEYS.current);
  await page.waitForTimeout(1500);
  await page.reload();
  await ready(page);
  const leftAt = await page.evaluate(() => Number.parseInt((window as { found?: string | null }).found ?? ''));
  expect('time in a hidden tab still counts when the tab is then closed', leftAt === hiddenAt, { hiddenAt, leftAt });

  // Two tabs.
  const second = await openGame(context);
  await page.bringToFront();
  await page.locator('dialog').waitFor();
  const stopped = await page.evaluate(async () => {
    const tick = window.testInterface!.state().tick;
    await new Promise((done) => setTimeout(done, 500));
    return window.testInterface!.state().tick === tick;
  });
  expect('an older tab stops and says so when the game opens in another', stopped);
  expect('the newer tab saves', await second.evaluate(() => window.testInterface!.storeNow()));
  await second.close();

  // Saves that cannot be used. Planted from an empty page, because leaving the game saves it.
  const newer = (await stored(page)).replace(`"version":${STATE_VERSION}`, `"version":${STATE_VERSION + 1}`);
  await page.close();
  for (const [name, save] of [['damaged', '1000\n{"broken'], ['too-new', newer]] as const) {
    page = await openEmptyPage(context);
    await page.evaluate(([keys, text]) => {
      localStorage.setItem(keys.current, text);
      localStorage.setItem(keys.previous, text);
    }, [KEYS, save] as const);
    const problems = collectProblems(page);
    await page.goto(url);
    await ready(page);
    await page.locator('dialog').waitFor();
    await page.screenshot({ path: join(shots, `save-${name}.png`) });
    const saving = await page.evaluate(() => window.testInterface!.saving());
    expect(`a ${name} save is refused and offers a fresh start`, saving.refusal === name && saving.status === 'waiting', saving);
    expect(`a ${name} save is left alone until the player decides`, (await stored(page)) === save);
    await page.getByRole('button', { name: 'Start again' }).click();
    await page.locator('dialog').waitFor({ state: 'detached' });
    const fresh = await page.evaluate(() => window.testInterface!.saving());
    expect(`a new game starts and saves after a ${name} save`, fresh.refusal === null && fresh.status === 'on', fresh);
    expect(`the ${name} save is put aside`, (await page.evaluate((key) => localStorage.getItem(key), KEYS.aside)) === save);
    expect(`no errors with a ${name} save`, problems.length === 0, problems);
    await page.close();
  }

  // A browser that blocks site data throws as soon as localStorage is touched.
  page = await context.newPage();
  const problems = collectProblems(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto(url);
  await ready(page);
  await page.waitForFunction(() => window.testInterface!.state().tick > 5);
  const blocked = await page.evaluate(() => window.testInterface!.saving());
  expect('the game runs where storage is blocked', blocked.status === 'unavailable' && problems.length === 0, problems);
} finally {
  await context.close();
  await server.close();
  rmSync(profile, { recursive: true, force: true });
}

for (const failure of failures) console.error(`ERROR ${failure}`);
process.exitCode = failures.length > 0 ? 1 : 0;

async function openGame(browser: BrowserContext): Promise<Page> {
  const page = await browser.newPage();
  // Notes the save before the game starts, since the game moves on at once.
  await page.addInitScript((key) => {
    (window as { found?: string | null }).found = localStorage.getItem(key);
  }, KEYS.current);
  await page.goto(url);
  await ready(page);
  return page;
}

/** A page that shares the game's storage without running the game. */
async function openEmptyPage(browser: BrowserContext): Promise<Page> {
  const page = await browser.newPage();
  // It names an icon, or Chrome asks for one and the missing file is reported on the next page.
  await page.route(`${url}empty`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  );
  await page.goto(`${url}empty`);
  return page;
}

function ready(page: Page): Promise<unknown> {
  return page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 });
}

/** The save that was there when the page opened. */
async function foundOnOpening(page: Page): Promise<SimState | null> {
  const save = await page.evaluate(() => (window as { found?: string | null }).found ?? '');
  const result = readSave(save.slice(save.indexOf('\n') + 1));
  return result.ok ? result.state : null;
}

async function tickOnOpening(page: Page): Promise<number> {
  return (await foundOnOpening(page))?.tick ?? -1;
}

function stored(page: Page): Promise<string> {
  return page.evaluate((key) => localStorage.getItem(key) ?? '', KEYS.current);
}

async function storedTick(page: Page): Promise<number> {
  return Number(/"tick":(\d+)/.exec(await stored(page))?.[1]);
}
