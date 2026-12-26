/**
 * Plays the game in a browser with a real mouse and keyboard: moves the camera, places, moves
 * and removes machines, fits parts to them, and pulls levers. Fails if the outcome is not what the player would expect.
 */
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
// Brings in the type of window.testInterface.
import type {} from '../src/dev/test-interface.ts';
import { nameOf } from '../src/interface/names.ts';
import { mainStrip, rollCells, writeSave } from '../src/sim/index.ts';
import { newPlayer, oldHands } from './interface/lessons.ts';
import { firstView, fittings, guidance, letters, nightPapers, shafts, speech } from './interface/playing.ts';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';
import { scenarios } from './lib/scenarios.ts';
import { sceneStarts } from './lib/scene-starts.ts';

const SIZE = { width: 1280, height: 720 };
const failures: string[] = [];
let checks = 0;

function expect(what: string, held: boolean, detail: unknown = ''): void {
  checks += 1;
  if (!held) failures.push(`${what}${detail === '' ? '' : `: ${JSON.stringify(detail)}`}`);
}

async function main(): Promise<void> {
  const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
  await server.listen();
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: SIZE });
    const problems = collectProblems(page);
    await page.goto(server.resolvedUrls!.local[0]!);
    await page.waitForFunction(() => window.testInterface !== undefined, null, { timeout: 30_000 });
    await start(page);
    for (const part of [building, buildingByKeys, nightCarriage, (page: Page) => nightPapers(page, expect), pegs, (page: Page) => fittings(page, expect), (page: Page) => shafts(page, expect), cameraByHand, carriage, splice, wildInput, firstMinute, cutting, (page: Page) => speech(page, expect), (page: Page) => firstView(page, expect), (page: Page) => guidance(page, expect), (page: Page) => letters(page, expect)]) {
      await part(page);
      await drawOne(page);
    }
    failures.push(...problems.map((problem) => `page: ${problem}`));
    // Each in a browser that remembers nothing, at the same time.
    const url = server.resolvedUrls!.local[0]!;
    await Promise.all([newPlayer(browser, url, expect), oldHands(browser, url, expect)]);
  } finally {
    await browser.close();
    await server.close();
  }

  for (const failure of failures) console.error(`ERROR ${failure}`);
  console.log(`Playing by hand: ${checks} checks, ${failures.length} failed.`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}

async function start(page: Page): Promise<void> {
  const { start } = scenarios['whole']!;
  await page.evaluate((save) => {
    const game = window.testInterface!;
    game.pause();
    game.load(save);
    game.advanceSeconds(1);
  }, writeSave(start));
  // The papers are measured when the browser shows a frame, and the camera then makes room for them.
  // Until that is over, the view moves by itself.
  await page.evaluate(() => new Promise((shown) => requestAnimationFrame(() => requestAnimationFrame(shown))));
  await wait(page, 2);
}

async function drawOne(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.testInterface!.setDrawing(true);
    window.testInterface!.advanceCamera(0);
    window.testInterface!.setDrawing(false);
  });
}

/** Lets real time pass for the camera, in a game that stands still. */
function wait(page: Page, seconds: number): Promise<void> {
  return page.evaluate((s) => window.testInterface!.advanceCamera(s), seconds);
}

/**
 * Waits for a frame that is really drawn. With it the browser reports how large the papers have become,
 * and only then does the camera make room for them. A slow Firefox takes its time over that.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done))));
  await wait(page, 2);
}

/** Plays on as the running game does, frame by frame. */
function play(page: Page, seconds: number): Promise<void> {
  return page.evaluate((frames) => {
    for (let i = 0; i < frames; i++) window.testInterface!.advanceTicks(1);
  }, Math.round(seconds * 20));
}

const cursor = (page: Page) => page.evaluate(() => document.querySelector('canvas')!.style.cursor);
const camera = (page: Page) => page.evaluate(() => window.testInterface!.camera());
const tools = (page: Page) => page.evaluate(() => window.testInterface!.building());
const machines = (page: Page) => page.evaluate(() => window.testInterface!.state().machines);

async function at(page: Page, run: string, bay: number): Promise<{ x: number; y: number }> {
  const bays = await page.evaluate(() => window.testInterface!.bays());
  const found = bays.find((b) => b.strip === 'near' && b.run === run && b.bay === bay);
  if (!found) throw new Error(`No bay ${bay} on ${run}`);
  return found;
}

async function moveTo(page: Page, { x, y }: { x: number; y: number }): Promise<void> {
  await page.mouse.move(x, y);
  await wait(page, 0.05);
}

async function building(page: Page): Promise<void> {
  const before = await machines(page);

  // Every run can be pointed at from the view the game opens with.
  await page.keyboard.press('1');
  await settle(page);
  for (const [run, bay] of [['stage', 0], ['ceiling', 2], ['floor', 0], ['floor', 8], ['return', 5]] as const) {
    await moveTo(page, await at(page, run, bay));
    const { tool, spot } = await tools(page);
    expect(`pointing at bay ${bay} of ${run}`, tool === 'place' && spot?.run === run && spot.bay === bay && spot.fits, spot);
  }

  await moveTo(page, await at(page, 'floor', 0));
  await page.mouse.down();
  await page.mouse.up();
  await wait(page, 0.05);
  const placed = (await machines(page)).filter((m) => !before.some((b) => b.id === m.id));
  expect('a click places one machine in the bay pointed at', placed.length === 1 && placed[0]!.run === 'floor' && placed[0]!.bay === 0, placed);
  expect('the tool is put away after placing', (await tools(page)).tool === 'hand');

  await page.keyboard.press('1');
  await moveTo(page, await at(page, 'floor', 2));
  const taken = (await tools(page)).spot;
  expect('a taken bay is refused with a reason', taken?.fits === false && !!taken.reason, taken);
  await page.mouse.down();
  await page.mouse.up();
  expect('a click on a taken bay places nothing', (await machines(page)).length === before.length + 1);
  await page.keyboard.press('Escape');
  await wait(page, 0.05);
  expect('Escape puts the tool away', (await tools(page)).tool === 'hand');

  // The Shaker, because it takes no steam.
  await page.keyboard.press('7');
  await page.keyboard.down('Shift');
  for (const bay of [6, 7]) {
    await moveTo(page, await at(page, 'ceiling', bay));
    await page.mouse.down();
    await page.mouse.up();
  }
  await page.keyboard.up('Shift');
  expect('Shift keeps the tool for another machine', (await tools(page)).tool === 'place');
  expect('and both were placed', (await machines(page)).filter((m) => m.run === 'ceiling' && m.bay >= 6).length === 2);
  const spot = await at(page, 'ceiling', 7);
  await page.mouse.click(spot.x, spot.y, { button: 'right' });
  await wait(page, 0.05);
  expect('a right click puts the tool away', (await tools(page)).tool === 'hand');

  // Dragging a machine carries it to another bay.
  const [carried] = placed;
  await settle(page);
  await moveTo(page, await at(page, 'floor', 0));
  expect('the pointer finds the machine', (await tools(page)).hovered === carried?.id, await tools(page));
  const eye = (await camera(page)).eye;
  await page.mouse.down();
  const goal = await at(page, 'floor', 4);
  await page.mouse.move(goal.x, goal.y, { steps: 8 });
  await wait(page, 0.05);
  expect('dragging carries the machine', (await tools(page)).tool === 'move');
  await page.mouse.up();
  const moved = (await machines(page)).find((m) => m.id === carried?.id);
  expect('it is put down in the new bay and is the same machine', moved?.run === 'floor' && moved.bay === 4, moved);
  await wait(page, 0.5);
  expect('carrying does not move the camera', distance(eye, (await camera(page)).eye) < 0.01);

  await moveTo(page, await at(page, 'floor', 4));
  await page.mouse.down();
  const full = await at(page, 'floor', 6);
  await page.mouse.move(full.x, full.y, { steps: 8 });
  await page.mouse.up();
  const swapped = (await machines(page)).filter((m) => m.run === 'floor' && [4, 6].includes(m.bay));
  expect('dropped on a taken bay it changes places with the machine there',
    swapped.length === 2 && swapped.find((m) => m.bay === 6)?.id === carried?.id, swapped);

  await moveTo(page, await at(page, 'floor', 6));
  await page.keyboard.press('Delete');
  expect('Delete removes the machine pointed at', !(await machines(page)).some((m) => m.id === carried?.id));
}

async function buildingByKeys(page: Page): Promise<void> {
  const before = await machines(page);
  await page.mouse.move(3, 3);
  await page.keyboard.press('1');
  const visited = [];
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft']) {
    await page.keyboard.press(key);
    await wait(page, 0.05);
    visited.push((await tools(page)).spot);
  }
  expect('the arrows carry the machine only to bays that take it', visited.every((spot) => spot?.fits), visited);
  expect('and each press to another one', new Set(visited.map((spot) => JSON.stringify(spot))).size === visited.length, visited);
  await page.keyboard.press('Enter');
  const last = visited.at(-1);
  const added = (await machines(page)).filter((m) => !before.some((b) => b.id === m.id));
  expect('Enter puts it down there', added.length === 1 && added[0]!.run === last?.run && added[0]!.bay === last.bay, added);
  await page.evaluate((machineId) => window.testInterface!.dispatch({ type: 'remove', machineId }), added[0]!.id);
}

/** It hangs in bay 7 of the return run, and a Shaker stands in bay 2. */
async function nightCarriage(page: Page): Promise<void> {
  await settle(page);
  const before = await page.evaluate(() => ({ night: window.testInterface!.state().night, spot: window.testInterface!.night()! }));
  // By the middle of its side, which is above its lower edge.
  const side = { x: before.spot.x, y: before.spot.y - 20 };
  await moveTo(page, side);
  expect('the pointer finds the night carriage', (await tools(page)).hovered === 'night' && (await cursor(page)) === 'grab', await tools(page));
  const bay = (await at(page, 'return', 7)).x - (await at(page, 'return', 6)).x;
  await page.mouse.down();
  await page.mouse.move(side.x - 2 * bay, side.y, { steps: 8 });
  await wait(page, 0.05);
  const rolled = await tools(page);
  expect('dragging rolls it along the rail', rolled.tool === 'move' && rolled.spot?.bay === 5 && rolled.spot.fits, rolled);
  await page.mouse.move(side.x - 5 * bay, side.y, { steps: 8 });
  await wait(page, 0.05);
  const stopped = await tools(page);
  expect('a machine in its way stops it, with a reason', stopped.spot?.fits === false && stopped.spot.reason === 'taken', stopped);
  await page.mouse.up();
  const night = () => page.evaluate(() => window.testInterface!.state().night);
  expect('and it stays where it was stopped', (await night()) === 4 && (await tools(page)).tool === 'hand', await night());

  // Back again, as a player without a mouse does it.
  await wait(page, 1);
  const now = await page.evaluate(() => window.testInterface!.night()!);
  await page.mouse.click(now.x, now.y - 20);
  expect('a click chooses it', (await tools(page)).selected === 'night', await tools(page));
  await page.keyboard.press('Delete');
  expect('it cannot be removed', (await night()) === 4, await night());
  await page.keyboard.press('Escape');
}

async function pegs(page: Page): Promise<void> {
  // The drum with the most room around it, so that no other one is under the pointer on the way up.
  const drums = await page.evaluate(() => window.testInterface!.drums());
  const room = (drum: (typeof drums)[number]) =>
    Math.min(...drums.map(({ machine, x, y }) => (machine === drum.machine ? Infinity : Math.hypot(x - drum.x, y - drum.y))));
  const [drum] = drums.sort((a, b) => room(b) - room(a));
  const pattern = async () => (await machines(page)).find((m) => m.id === drum!.machine)!.pegs;
  // Whoever clicks a machine for the first time wants to know what it is. The top peg is under the pointer.
  const unread = await pattern();
  const top = { x: drum!.x, y: drum!.y - 10 };
  await moveTo(page, top);
  await page.mouse.click(top.x, top.y);
  await page.mouse.click(top.x, top.y);
  expect('the first click on a drum only chooses the machine, however quickly the next one follows', (await tools(page)).selected === drum!.machine && String(await pattern()) === String(unread), { drum, now: await pattern(), unread });
  // The game tells a double click by the time between the two.
  await page.waitForTimeout(600);
  // Feels its way up from the middle of the drum to the peg at the top.
  let peg = null;
  for (let up = 0; up < 40 && !peg; up += 2) {
    await moveTo(page, { x: drum!.x, y: drum!.y - up });
    peg = (await tools(page)).peg;
  }
  expect('the pointer finds a peg above the middle of the drum', drum!.visible && peg?.machine === drum!.machine, { drum, peg });
  const before = await pattern();
  await page.mouse.down();
  await page.mouse.up();
  const after = await pattern();
  const turned = after.flatMap((on, i) => (on === before[i] ? [] : [i]));
  expect('a click turns that peg and no other', turned.length === 1 && turned[0] === peg?.peg, turned);
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('Escape');
}

async function cameraByHand(page: Page): Promise<void> {
  // The point under the mouse stays under it while zooming.
  const start = await at(page, 'floor', 3);
  await page.mouse.move(start.x, start.y);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120);
  await wait(page, 1.5);
  const zoomed = await at(page, 'floor', 3);
  const slip = Math.hypot(zoomed.x - start.x, zoomed.y - start.y);
  expect('zooming keeps the place under the mouse', slip < 6, slip);

  // Dragging moves the works exactly with the mouse. It starts beside them, where no paper lies.
  await page.mouse.move(560, 560);
  await wait(page, 0.05);
  await page.mouse.down();
  await page.mouse.move(620, 530, { steps: 6 });
  await wait(page, 0.02);
  const dragged = await at(page, 'floor', 3);
  const lag = Math.hypot(dragged.x - zoomed.x - 60, dragged.y - zoomed.y + 30);
  expect('dragging holds the works under the mouse', lag < 8, lag);
  await page.waitForTimeout(100);
  await page.mouse.up();

  const before = await camera(page);
  await page.keyboard.down('KeyD');
  await wait(page, 0.4);
  await page.keyboard.up('KeyD');
  expect('D slides to the right', (await camera(page)).eye[0]! > before.eye[0]! + 1);

  await page.keyboard.press('Home');
  await wait(page, 2);
  const all = await page.evaluate(() => window.testInterface!.bays());
  expect('Home shows every bay', all.every(onScreen), all.filter((bay) => !onScreen(bay)));
}

async function carriage(page: Page): Promise<void> {
  await page.keyboard.press('KeyC');
  let last = (await camera(page)).eye;
  let longest = 0;
  for (let i = 0; i < 40; i++) {
    await wait(page, 0.1);
    const { eye } = await camera(page);
    longest = Math.max(longest, distance(last, eye));
    last = eye;
  }
  const seated = await camera(page);
  expect('C sits down in the carriage', seated.mode === 'carriage' && seated.inside === 1, seated);
  expect('on the way in, the camera never jumps', longest < 12, longest);

  // The lever stands on its axle, and follows a hand that takes hold of it.
  const speed = () => page.evaluate(() => window.testInterface!.state().regulator);
  const { x, y } = await page.evaluate(() => window.testInterface!.lever());
  const speeds: number[] = [];
  await moveTo(page, { x, y: y - 40 });
  expect('the regulator can be taken hold of', (await cursor(page)) === 'grab');
  await page.mouse.down();
  for (const [right, up] of [[-90, 20], [0, 80], [90, 20]] as const) {
    await moveTo(page, { x: x + right, y: y - up });
    speeds.push(await speed());
  }
  await page.mouse.up();
  expect('dragging it from left to right goes faster', speeds[0]! < speeds[1]! && speeds[1]! < speeds[2]!, speeds);
  await moveTo(page, { x: x - 90, y: y - 20 });
  expect('and it stays where it was let go', (await speed()) === speeds[2]);

  await page.keyboard.press('Escape');
  await wait(page, 4);
  const out = await camera(page);
  expect('Escape goes back out to the shed', out.mode === 'shed' && out.inside === 0 && out.clearance >= -0.01, out);

  // Clicking the carriage is the other way in.
  const door = await at(page, 'stage', 8);
  await moveTo(page, door);
  await page.mouse.down();
  await page.mouse.up();
  await wait(page, 4);
  expect('a click on the carriage sits down in it', (await camera(page)).mode === 'carriage');
  await page.mouse.wheel(0, 240);
  await wait(page, 4);
  expect('scrolling back leaves it', (await camera(page)).mode === 'shed');
}

/** From an empty factory: turn the crank, come out, and take the first machine from the crane. */
async function firstMinute(page: Page): Promise<void> {
  await page.evaluate(() => window.testInterface!.reset(1));
  await wait(page, 0.1);
  expect('a new game opens in the carriage', (await camera(page)).mode === 'carriage');

  const steps = () => page.evaluate(() => window.testInterface!.state().strips[0]!.steps);
  const still = await steps();
  await play(page, 2);
  expect('nothing moves until somebody turns the crank', (await steps()) === still);
  await moveTo(page, await page.evaluate(() => window.testInterface!.lever()));
  expect('the crank can be taken hold of', (await cursor(page)) === 'grab');
  await page.mouse.down();
  await play(page, 2);
  await page.mouse.up();
  const cranked = await steps();
  expect('holding it turns the belt', cranked > still, cranked);

  // The camera draws back by itself, and the crane holds out the first machine.
  const inHand = () => page.evaluate(() => window.testInterface!.building().tool === 'place');
  for (let i = 0; i < 80 && !(await inHand()); i++) await play(page, 0.25);
  const offered = await tools(page);
  expect('the first machine is held out', offered.kind === 'crimper' && (await camera(page)).mode === 'shed', offered);
  expect('it waits over its own bay while the pointer rests', offered.spot === null, offered.spot);
  expect('the child goes on turning the crank', (await steps()) > cranked + 8);
  await moveTo(page, await at(page, 'stage', 0));
  const { spot } = await tools(page);
  expect('it follows the pointer once that moves', spot?.run === 'stage' && spot.bay === 0 && spot.fits, spot);
  await page.mouse.down();
  await page.mouse.up();
  await play(page, 1);
  expect('a click lets it down', (await machines(page)).length === 1);
}

/** Joins the ends of the land. Between two ticks the strip lies along another path, and all that stands on it with it. */
async function splice(page: Page): Promise<void> {
  const start = structuredClone(scenarios['undercroft']!.start);
  mainStrip(start).roll = Math.floor(rollCells(start) / 5);
  await page.evaluate((save) => window.testInterface!.load(save), writeSave(start));
  // A game in which nothing has moved yet opens in the carriage.
  await page.keyboard.press('Escape');
  await play(page, 4);
  const joined = () => page.evaluate(() => window.testInterface!.state().strips[0]!.joined);
  expect('the land is open before the splice', !(await joined()));
  await page.locator('.offer', { hasText: nameOf('splice') }).click();
  expect('a click on its ticket joins the ends', await joined());
  await drawOne(page);
  await play(page, 4);
  await drawOne(page);
}

/** The belt stands, and the shears come down over the strip. A click or the space bar cuts it, but not before they hang there. */
async function cutting(page: Page): Promise<void> {
  const arrival = () => page.evaluate(() => window.testInterface!.state().arrival);
  const save = writeSave(sceneStarts['silence']!.starts['poor']!());
  const again = async () => {
    await page.evaluate((save) => void window.testInterface!.load(save), save);
    await play(page, 0.1);
  };
  /** Where they hang in the picture of the scene. */
  const shears = { x: SIZE.width * 0.37, y: SIZE.height * 0.52 };

  await again();
  await moveTo(page, shears);
  await play(page, 12);
  await page.mouse.down();
  await play(page, 0.1);
  await page.mouse.up();
  await page.keyboard.down('Space');
  await play(page, 10);
  await page.keyboard.up('Space');
  expect('nothing that is pressed before the shears hang there cuts the strip', (await arrival()) === 'arrived');
  expect('the shears offer a click', (await cursor(page)) === 'pointer');
  await moveTo(page, { x: SIZE.width * 0.8, y: SIZE.height * 0.2 });
  await page.mouse.down();
  await play(page, 0.1);
  await page.mouse.up();
  expect('a click beside them does nothing', (await arrival()) === 'arrived');
  await moveTo(page, shears);
  // Down and up between two frames, as a quick hand does on a slow computer.
  await page.mouse.down();
  await page.mouse.up();
  await play(page, 0.1);
  expect('a click on the shears cuts the strip', (await arrival()) === 'cut');

  await again();
  await play(page, 22);
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await play(page, 0.1);
  expect('and so does the space bar', (await arrival()) === 'cut');
}

/** Shoves the camera about at random. It must never lose the works or go into them. */
async function wildInput(page: Page): Promise<void> {
  let seed = 12345;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lost: unknown[] = [];
  for (let i = 0; i < 120; i++) {
    const [x, y] = [100 + random() * 1080, 60 + random() * 600];
    await page.mouse.move(x, y);
    if (random() < 0.45) await page.mouse.wheel(0, Math.round((random() - 0.55) * 1500));
    else {
      const button = random() < 0.5 ? 'left' : 'right';
      await page.mouse.down({ button });
      await page.mouse.move(random() * 1280, random() * 720, { steps: 3 });
      await page.mouse.up({ button });
    }
    await page.keyboard.press('Escape');
    await wait(page, 0.25);
    // A picture now and then, for the errors that only drawing brings up.
    if (i % 20 === 0) await drawOne(page);
    const { clearance, mode, seen } = await camera(page);
    if (mode !== 'shed') {
      await wait(page, 4);
      continue;
    }
    if (clearance < -0.01 || seen < 4) lost.push({ i, clearance, seen });
  }
  expect('after rough handling the works are in view and the camera is outside them', lost.length === 0, lost.slice(0, 3));
}

function onScreen({ x, y }: { x: number; y: number }): boolean {
  return x > 0 && y > 0 && x < SIZE.width && y < SIZE.height;
}

function distance(a: number[], b: number[]): number {
  return Math.hypot(...a.map((value, i) => value - b[i]!));
}

await main();
