/** A new player who does what the conductor writes and nothing else. For check-playing.ts, and for pictures. */
import type { Browser, Page } from 'playwright-core';
import type {} from '../../src/dev/test-interface.ts';
import { createState, writeSave } from '../../src/sim/index.ts';
import { lessonCard, lessonPage, lessons } from '../../src/words/index.ts';
import { collectProblems } from '../lib/browser.ts';

type FirstLesson = keyof typeof lessons;

/** The lesson that is on the card now, by the name that it has in src/words. Null while there is no card. */
export async function lessonOf(page: Page): Promise<FirstLesson | null> {
  const todo = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.lesson');
    return card?.offsetParent ? card.querySelector('.todo')!.textContent : null;
  });
  return (Object.keys(lessons) as FirstLesson[]).find((id) => lessons[id].todo === todo) ?? null;
}

/** Plays on frame by frame, with everything that follows the picture. */
export const play = (page: Page, seconds: number): Promise<void> => page.evaluate((frames) => {
  for (let i = 0; i < frames; i++) window.testInterface!.advanceTicks(1);
}, Math.max(1, Math.round(seconds * 20)));

const middleOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
});

async function press(page: Page, { x, y }: { x: number; y: number }): Promise<void> {
  await page.mouse.move(x, y);
  await play(page, 0.1);
  await page.mouse.click(x, y);
  await play(page, 0.1);
}

/** The first free bay that glows, or else the one after the last machine. */
async function setDown(page: Page): Promise<void> {
  const bay = await page.evaluate(() => {
    const game = window.testInterface!;
    const next = Math.max(-1, ...game.state().machines.map(({ bay }) => bay)) + 1;
    return game.building().tool === 'place' ? game.bays().find(({ run, bay }) => run === 'stage' && bay === next)! : null;
  });
  if (bay) await press(page, bay);
}

/** What the player does about each lesson. For those without an entry they wait. */
const ANSWERS: Partial<Record<FirstLesson, (page: Page) => Promise<void>>> = {
  crank: async (page) => {
    if (await page.evaluate(() => window.testInterface!.camera().mode !== 'carriage')) return;
    const { x, y } = await page.evaluate(() => window.testInterface!.lever());
    await page.mouse.move(x, y);
    await page.mouse.down();
    await play(page, 4);
    await page.mouse.up();
  },
  crimper: setDown,
  flocker: setDown,
  ticket: async (page) => {
    const { x, y } = await middleOf(page, '.slot:has(.printed-ticket)');
    await page.mouse.move(x, y);
  },
  seat: async (page) => press(page, await middleOf(page, '.passes .pass')),
  back: async (page) => press(page, await middleOf(page, '.passes .pass')),
  fetch: async (page) => press(page, await middleOf(page, '.rack .ticket.covered')),
  shepherd: async (page) => {
    if (await page.evaluate(() => window.testInterface!.building().tool === 'hand')) await press(page, await middleOf(page, '.rack .ticket:nth-child(3)'));
    await setDown(page);
  },
  drums: async (page) => press(page, await middleOf(page, '.rack .ticket.covered')),
  peg: async (page) => press(page, await middleOf(page, '.rows .peg')),
  turns: async (page) => {
    // Every other section goes without the Crimper.
    const next = await page.evaluate(() => {
      const { pegs } = window.testInterface!.state().machines[0]!;
      return pegs.findIndex((on, i) => on !== (i % 2 === 1));
    });
    if (next >= 0) await press(page, await middleOf(page, `.rows .peg[data-column="${next}"]`));
  },
};

/**
 * Looks at the card once a second and does what it says, for so many minutes at most. `seen` is called whenever there
 * is another one on it, before anything is done, and ends it with `true`.
 */
export async function followLessons(page: Page, minutes: number, seen: (lesson: FirstLesson | null) => Promise<boolean | void>): Promise<void> {
  let last: FirstLesson | null | undefined;
  for (let passed = 0; passed < minutes * 60; passed += 1) {
    const lesson = await lessonOf(page);
    if (lesson !== last && (await seen((last = lesson)))) return;
    if (lesson) await ANSWERS[lesson]?.(page);
    await play(page, 1);
  }
}

/** Opens the game as somebody whose browser remembers nothing, or only `kept`. */
export async function open(browser: Browser, url: string, kept: object = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate((text) => localStorage.setItem('stationary-express:interface', text), JSON.stringify(kept));
  await reload(page);
  return page;
}

async function reload(page: Page): Promise<void> {
  await page.reload();
  await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 60_000 });
  await page.evaluate(() => {
    const game = window.testInterface!;
    game.pause();
    game.setDrawing(false);
    game.openMenu(null);
  });
  // The papers are measured when the browser shows a frame.
  await page.evaluate(() => new Promise((shown) => requestAnimationFrame(() => requestAnimationFrame(shown))));
  await play(page, 0.5);
}

type Expect = (what: string, held: boolean, detail?: unknown) => void;

const punched = (page: Page) => page.evaluate(() => {
  const count = (part: string) => document.querySelector(`.lesson-stub .${part}`)!.getAttribute('d')!.split('Z').length - 1;
  // The paper is a piece of its own around its holes.
  return { holes: count('paper') - 1, left: count('open') };
});

/** The whole first shift by hand, with the game closed and opened again halfway. */
export async function newPlayer(browser: Browser, url: string, expect: Expect): Promise<void> {
  const page = await open(browser, url);
  const problems = collectProblems(page);
  const seen: (FirstLesson | null)[] = [];
  const follow = (until: FirstLesson | null) => followLessons(page, 8, async (lesson) => {
    if (lesson) seen.push(lesson);
    return lesson === until && seen.length > 0;
  });
  expect('the first picture stands alone', (await lessonOf(page)) === null);
  await follow('peg');
  const before = await punched(page);
  expect('eight lessons are done when the pegs come', before.holes === 8 && before.left === 2, before);
  await page.evaluate(() => window.testInterface!.storeNow());
  await reload(page);
  await play(page, 1);
  expect('after a reload the lessons go on where they were', (await lessonOf(page)) === 'peg' && (await punched(page)).holes === 8, { lesson: await lessonOf(page), ...(await punched(page)) });
  await follow('rest');
  expect('somebody who does only what the notes say learns all ten', (await punched(page)).left === 0, await punched(page));
  const all: FirstLesson[] = ['crank', 'works', 'crimper', 'hills', 'flocker', 'follow', 'ticket', 'seat', 'back', 'fetch', 'shepherd', 'repeat', 'drums', 'peg', 'turns', 'change', 'rest'];
  expect('and has seen every note', all.every((id) => seen.includes(id)), seen);
  await play(page, 40);
  expect('after which there is nothing more to learn', (await lessonOf(page)) === null, await lessonOf(page));
  const { minutes, money } = await page.evaluate(() => {
    const { tick, money } = window.testInterface!.state();
    return { minutes: tick / 1200, money };
  });
  expect('all that takes less than six minutes', minutes < 6, { minutes, money });
  for (const problem of problems) expect('without a fault on the page', false, problem);
  await page.context().close();
}

/** Those who want no lessons, or have had them. */
export async function oldHands(browser: Browser, url: string, expect: Expect): Promise<void> {
  const page = await open(browser, url);
  await play(page, 4);
  expect('a new player gets a note after a few seconds', (await lessonOf(page)) === 'crank');
  await page.getByRole('button', { name: lessonCard.skip }).click();
  await play(page, 0.2);
  expect('one press puts an end to them', (await lessonOf(page)) === null);
  await page.evaluate(() => window.testInterface!.reset(5));
  await play(page, 6);
  expect('also in the next game', (await lessonOf(page)) === null);
  await page.evaluate(() => window.testInterface!.openMenu('lessons'));
  await page.getByRole('button', { name: lessonPage.again }).click();
  await play(page, 4);
  expect('until they are asked for in the menu', (await lessonOf(page)) === 'crank');

  await page.context().close();

  const travelled = createState(5);
  travelled.countries = [{ land: 'GGGGGGGG'.repeat(9), cells: 9000 }];
  const later = await open(browser, url);
  await later.evaluate((save) => void window.testInterface!.load(save), writeSave(travelled));
  await play(later, 6);
  expect('whoever has arrived once gets none', (await lessonOf(later)) === null, await lessonOf(later));
  await later.context().close();
}
