/** What check-playing.ts does with the paper: a machine's label, turned over, and the parts on its back. */
import type { Page } from 'playwright-core';
import type {} from '../../src/dev/test-interface.ts';

type Expect = (what: string, held: boolean, detail?: unknown) => void;

export async function fittings(page: Page, expect: Expect): Promise<void> {
  const wait = (seconds: number) => page.evaluate((s) => window.testInterface!.advanceCamera(s), seconds);
  const row = page.locator('.rows .row', { hasText: 'Village Press' }).first();
  const look = async () => {
    await wait(0.1);
    return page.evaluate(() => {
      const { machines, money } = window.testInterface!.state();
      const { fitting, feels } = machines.find(({ kind }) => kind === 'village-press')!;
      return { fitting, feels, money, isOver: document.querySelector('.label:not([hidden])')?.classList.contains('over') ?? null };
    });
  };
  const before = await look();

  await row.locator('.place').click();
  expect('the outline on a row opens the back of that machine\'s label', (await look()).isOver === true);
  // Each frame spends a few milliseconds on running the works ahead, so a slow computer needs more of them.
  let frames = 0;
  while (frames < 1500 && !(await isReckoned(page))) {
    await page.evaluate(() => {
      for (let i = 0; i < 25; i++) window.testInterface!.advanceCamera(1 / 60);
    });
    frames += 25;
  }
  expect('every part says what it would add', await isReckoned(page), { frames });

  await page.locator('.part').first().click();
  const bought = await look();
  expect('a click fits a part, for its price', bought.fitting === 'feeler' && bought.money < before.money, bought);
  await page.locator('.feel').nth(2).click();
  expect('a click sets the feeler, for nothing', (await look()).feels === 'hill' && (await look()).money === bought.money);

  await page.locator('.part').last().hover();
  await wait(0.1);
  const thought = await page.locator('.pictures .place').evaluate((place) => ({ id: place.dataset['id'], isThought: place.classList.contains('only-thought') }));
  expect('pointing at another part only shows it', thought.id === 'flywheel' && thought.isThought && (await look()).fitting === 'feeler', thought);

  await page.keyboard.press('f');
  expect('F turns the label to its front', (await look()).isOver === false);
  expect('which names the part that it carries', (await page.locator('.turn').innerText()).includes('Feeler'));
  await page.keyboard.press('f');
  await look();
  await page.locator('.part').first().click();
  const after = await look();
  expect('a second click takes the part off and pays all of it back', after.fitting === null && after.money === before.money, { before, after });
  await page.keyboard.press('Escape');
  expect('Escape puts the label away', (await look()).isOver === null);
}

function isReckoned(page: Page): Promise<boolean> {
  return page.evaluate(() => [...document.querySelectorAll('.part .change, .feel:not([aria-checked="true"]) .change')].every(({ textContent }) => textContent !== ''));
}
