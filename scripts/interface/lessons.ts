/** A new player who does what the conductor writes and nothing else. For check-playing.ts, and for pictures. */
import type { Page } from 'playwright-core';
import type {} from '../../src/dev/test-interface.ts';
import { lessons } from '../../src/words/index.ts';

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

/** Looks at the card once a second. `seen` is called whenever there is another one on it, before anything is done. */
export async function followLessons(page: Page, minutes: number, seen: (lesson: FirstLesson | null, seconds: number) => Promise<void>): Promise<void> {
  let last: FirstLesson | null | undefined;
  for (let passed = 0; passed < minutes * 60; passed += 1) {
    const lesson = await lessonOf(page);
    if (lesson !== last) await seen((last = lesson), passed);
    if (lesson) await ANSWERS[lesson]?.(page);
    await play(page, 1);
  }
}
