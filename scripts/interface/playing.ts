/** What check-playing.ts does with the paper: a machine's label, turned over, and the parts on its back. */
import type { Page } from 'playwright-core';
import type {} from '../../src/dev/test-interface.ts';
import { Simulation, stateWith, writeSave } from '../../src/sim/index.ts';
import type { SimState } from '../../src/sim/index.ts';

/** A game in which nothing has moved yet opens on the bench, so this one has moved a little. */
export function underWay(state: SimState): SimState {
  const simulation = new Simulation(state);
  for (let i = 0; i < 20; i++) simulation.step();
  return state;
}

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

  await page.locator('.part').last().click();
  const bought = await look();
  expect('a click fits a part, for its price', bought.fitting === 'feeler' && bought.money < before.money, bought);
  await page.locator('.feel').nth(2).click();
  expect('a click sets the feeler, for nothing', (await look()).feels === 'hill' && (await look()).money === bought.money);

  await page.locator('.part').first().hover();
  await wait(0.1);
  const thought = await page.locator('.pictures .place').evaluate((place) => ({ id: place.dataset['id'], isThought: place.classList.contains('only-thought') }));
  expect('pointing at another part only shows it', thought.id === 'mallet' && thought.isThought && (await look()).fitting === 'feeler', thought);

  await page.keyboard.press('f');
  expect('F turns the label to its front', (await look()).isOver === false);
  expect('which names the part that it carries', (await page.locator('.turn').innerText()).includes('Feeler'));
  await page.keyboard.press('f');
  await look();
  await page.locator('.part').last().click();
  const after = await look();
  expect('a second click takes the part off and pays all of it back', after.fitting === null && after.money === before.money, { before, after });
  await page.keyboard.press('Escape');
  expect('Escape puts the label away', (await look()).isOver === null);
}

function isReckoned(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const gains = [...document.querySelectorAll('.part .change, .feel:not([aria-checked="true"]) .change')];
    return gains.length > 0 && gains.every(({ textContent }) => textContent !== '');
  });
}

export async function shafts(page: Page, expect: Expect): Promise<void> {
  const look = async () => {
    await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
    return page.evaluate(() => Object.values(window.testInterface!.state().shafts).map(({ setFast }) => setFast));
  };
  const before = await look();
  const lever = page.locator('.gear:not(.stuck)').first();
  await lever.click();
  const moved = await look();
  expect('a click on a lever moves the shaft of that run, and no other', moved.filter((fast, i) => fast !== before[i]).length === 1, { before, moved });
  expect('the line below names the shaft', /^Shaft/.test(await page.locator('.line').innerText()));
  await lever.click();
  expect('a second click moves it back', (await look()).every((fast, i) => fast === before[i]));
  await page.mouse.move(3, 3);
}

/** The papers of the night carriage, which hangs already. */
export async function nightPapers(page: Page, expect: Expect): Promise<void> {
  const wait = () => page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  const label = page.locator('.label:not([hidden])');
  await page.evaluate(() => {
    const game = window.testInterface!;
    game.setDrawing(false);
    for (let i = 0; i < 200 && document.querySelectorAll('.tickets.night .printed-ticket').length < 8; i++) game.playSeconds(1);
    game.setDrawing(true);
  });
  const head = page.locator('.tickets.night .stop');
  await head.click();
  await wait();
  expect('the head of its row opens the label of the night carriage', (await label.locator('.half').count()) === 2 && /£\d/.test(await label.innerText()));
  await head.click();
  await wait();
  expect('and closes it', (await label.count()) === 0);
  await page.locator('.tickets.night .slot').first().hover();
  await wait();
  const pulled = page.locator('.pulled-out:not([hidden])');
  expect('pointing at a ticket shows both halves', (await pulled.locator('.half.day').count()) === 1 && (await pulled.locator('.half.night').count()) === 1);
  await page.mouse.move(3, 3);
  await wait();
  expect('for as long as it is pointed at', (await pulled.count()) === 0);
}

/** What tells a new player where to go: the machine that was bought, the one that a part would help, and the station. */
export async function guidance(page: Page, expect: Expect): Promise<void> {
  const load = (state: SimState) => page.evaluate((save) => {
    const game = window.testInterface!;
    game.load(save);
    game.playSeconds(1);
  }, writeSave(underWay(state)));

  const first = stateWith({ phase: 'stage', sectionsPerMinute: 12, levels: { boiler: 1 }, machines: [{ kind: 'crimper', run: 'stage', bay: 0 }, { kind: 'flocker', run: 'stage', bay: 1 }] });
  first.unlocked = first.unlocked.filter((id) => ['crimper', 'flocker'].includes(id));
  first.money = 1_000;
  await load(first);
  await page.locator('.covered').click();
  await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  const inHand = await page.evaluate(() => window.testInterface!.building().kind);
  expect('a machine from under the dust sheet goes straight into the hand', inHand === 'shepherd', inHand);
  await page.keyboard.press('Escape');

  const late = stateWith({
    phase: 'loop', sectionsPerMinute: 36, stationParts: 1, levels: { gearing: 2, boiler: 4, carriage: 2 },
    machines: [
      { kind: 'crimper', run: 'floor', bay: 1, pegs: '11001010' }, { kind: 'flocker', run: 'floor', bay: 2 }, { kind: 'flocker', run: 'floor', bay: 3 },
      { kind: 'planter', run: 'floor', bay: 5, pegs: '10110101' }, { kind: 'village-press', run: 'floor', bay: 6, pegs: '01000010' },
    ],
  });
  late.money = 60_000;
  await load(late);
  // It looks for a millisecond in every frame, so a slow computer needs more of them.
  const found = page.locator('.place.found');
  await page.evaluate(() => {
    const game = window.testInterface!;
    game.setDrawing(false);
    for (let i = 0; i < 6000 && !document.querySelector('.place.found'); i++) game.advanceTicks(1);
    game.setDrawing(true);
  });
  expect('the row of the machine that a part would help the most shows that part', (await found.count()) === 1);
  const part = await found.getAttribute('data-id');
  await found.click();
  await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  expect('a click on it opens the label where it can be fitted', (await page.locator('.label.over .part').count()) > 0, part);
  await page.keyboard.press('Escape');

  await page.locator('.goal').click();
  await page.mouse.move(3, 3);
  await page.evaluate(() => window.testInterface!.advanceCamera(0.1));
  const parts = await page.evaluate(() => window.testInterface!.state().stationParts);
  expect('a click on the station\'s ticket builds the next part', parts === 2, parts);
  expect('and a string leads to it on the belt', (await page.locator('.string:not([hidden])').count()) === 1);
}

/** Until there is a cellar, the camera stands close. No paper may lie on the stage then, whatever stands there. */
export async function firstView(page: Page, expect: Expect): Promise<void> {
  const before = page.viewportSize()!;
  const kinds = ['crimper', 'flocker', 'shepherd', 'planter'];
  for (const size of [{ width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    for (const count of [2, 4]) {
      const machines = kinds.slice(0, count).map((kind, bay) => ({ kind, run: 'stage', bay }));
      const covered = await page.evaluate(async (save) => {
        const game = window.testInterface!;
        game.load(save);
        game.advanceSeconds(60);
        game.advanceCamera(3);
        // The camera hears of the size of the papers after they have been laid out.
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        game.advanceCamera(3);
        // A machine is as tall below its drum as the next one is away.
        const drums = game.drums();
        const height = drums[1]!.x - drums[0]!.x;
        return drums.filter(({ x, y }) => [0, 0.5, 1].some((down) => !(document.elementFromPoint(x, y + down * height) instanceof HTMLCanvasElement)));
      }, writeSave(underWay(stateWith({ phase: 'stage', sectionsPerMinute: 12, levels: {}, machines }))));
      expect(`with ${count} machines at ${size.width}x${size.height} no paper lies on a machine`, covered.length === 0, covered);
    }
  }
  await page.setViewportSize(before);
}

/** The letters that lie on the picture, and the end of a run. */
export async function letters(page: Page, expect: Expect): Promise<void> {
  const wait = (seconds: number) => page.evaluate((s) => window.testInterface!.advanceCamera(s), seconds);
  await page.evaluate(() => window.testInterface!.openMenu('title'));
  await wait(0.1);
  await page.locator('.entry').last().click();
  await page.locator('.letter .choices button').first().click();
  expect('a click answers the letter about a new journey', (await page.locator('.letter').count()) === 0);
  await page.evaluate(() => window.testInterface!.openMenu(null));

  await page.evaluate((save) => {
    const game = window.testInterface!;
    game.load(save);
    game.playSeconds(130);
    game.dispatch({ type: 'stop' });
    for (let i = 0; i < 400 && game.state().arrival !== 'arrived'; i++) game.playSeconds(0.5);
    game.dispatch({ type: 'cut' });
  }, writeSave(stateWith({ phase: 'loop', sectionsPerMinute: 36, stationParts: 6, levels: { gearing: 3 }, machines: [{ kind: 'crimper', run: 'floor', bay: 0 }] })));
  // The last scene plays first. It takes about 100 seconds.
  for (let i = 0; i < 150 && (await page.locator('.arrival').count()) === 0; i++) {
    await page.evaluate(() => window.testInterface!.playSeconds(1));
    await wait(0.1);
  }
  const offered = await page.evaluate(() => window.testInterface!.state().offered);
  await page.locator('.keepsake').nth(1).click();
  expect('a click takes a keepsake', (await page.locator('.keepsake[aria-pressed="true"]').count()) === 1);
  await page.locator('.go-on').click();
  await wait(0.1);
  const { arrival, keepsakes, countries } = await page.evaluate(() => window.testInterface!.state());
  expect('a click starts the next run with it', arrival === 'running' && keepsakes.includes(offered[1]!) && countries.length === 1, { arrival, keepsakes });
}

/** What passengers say in the carriage hangs above whoever says it, and leaves the crank free. */
export async function speech(page: Page, expect: Expect): Promise<void> {
  const said = await page.evaluate(() => {
    const game = window.testInterface!;
    game.reset(1);
    // As a player begins again: with passengers who have not said anything yet.
    game.dispatch({ type: 'begin-again' });
    const slip = document.querySelector<HTMLElement>('.says')!;
    for (let i = 0; i < 100 && slip.hidden; i++) {
      game.dispatch({ type: 'crank' });
      game.advanceTicks(1);
    }
    const { left, right, top, bottom } = slip.getBoundingClientRect();
    const { x, y } = game.lever();
    return { words: slip.innerText, tail: slip.dataset['tail'], coversCrank: left < x && x < right && top < y && y < bottom, page: left > 0 && top > 0 && right < innerWidth };
  });
  expect('the first words hang above whoever says them', said.words !== '' && said.tail !== undefined && said.page, said);
  expect('and leave the crank free', !said.coversCrank, said);
}
