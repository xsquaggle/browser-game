import { expect, test } from 'vitest';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { ReadonlyState, Strip } from '../sim/index.ts';
import { look } from '../techart/style/poster-material.ts';
import { HallLife, Skies } from './hall-life.ts';
import type { Works } from './works.ts';

const FRAME = 1 / 60;
const belt = (cellsPerSecond: number) => ({ id: 'near', moved: cellsPerSecond / TICKS_PER_SECOND, joined: false }) as Strip;
/** The game around a strip, as far as the hall looks at it. */
const game = (strip: Strip) => ({ strips: [strip] }) as unknown as ReadonlyState;
const WORKS = { shut: true, stage: { from: 0, y: 0 } } as Works;
/** The frame after the last one, and a frame after time was wound on. */
const NEXT = { now: 0, passed: FRAME * TICKS_PER_SECOND };
const LATER = { now: 0, passed: 400 };

/** Lets so many seconds pass at a belt speed, and says how hard things swing then. */
function after(life: HallLife, seconds: number, cellsPerSecond: number, strip = belt(0)): number {
  strip.moved = cellsPerSecond / TICKS_PER_SECOND;
  const state = game(strip);
  for (let passed = 0; passed < seconds; passed += FRAME) life.sync(state, WORKS, NEXT, FRAME);
  return life.shake;
}

test('whoever opens the game or loads a save finds everything swinging already', () => {
  const life = new HallLife();
  life.sync(game(belt(5)), WORKS, NEXT, FRAME);
  expect(life.shake).toBeCloseTo(1);
  const loaded = belt(0);
  life.sync(game(loaded), WORKS, NEXT, FRAME);
  expect(life.shake).toBe(0);
  // Time is wound on without a frame, as the screenshot scripts do.
  loaded.moved = 5 / TICKS_PER_SECOND;
  life.sync(game(loaded), WORKS, LATER, FRAME);
  expect(life.shake).toBeCloseTo(1);
});

test('starts late when the belt starts, and settles late when it stops', () => {
  const life = new HallLife();
  const strip = belt(0);
  life.sync(game(strip), WORKS, NEXT, FRAME);
  expect(life.shake).toBe(0);
  // Half a second after the start hardly anything moves yet. After eight seconds everything does.
  expect(after(life, 0.5, 5, strip)).toBeLessThan(0.1);
  expect(after(life, 7.5, 5, strip)).toBeGreaterThan(0.9);
  // Two seconds after the belt has stopped things still swing nearly as far, and half a minute later they hang still.
  expect(after(life, 2, 0, strip)).toBeGreaterThan(0.7);
  expect(after(life, 30, 0, strip)).toBeLessThan(0.02);
});

test('swings further on a faster belt, but not without end', () => {
  const slow = after(new HallLife(), 20, 1.3);
  const fast = after(new HallLife(), 20, 5);
  expect(slow).toBeGreaterThan(0.4);
  expect(fast).toBeGreaterThan(slow);
  expect(after(new HallLife(), 20, 40)).toBeLessThanOrEqual(1.2);
});

test('counts the seconds round and round, and does not let a pause swing on', () => {
  const life = new HallLife();
  const strip = belt(5);
  life.sync(game(strip), WORKS, NEXT, 3600);
  expect(look.uSway.value.y).toBeCloseTo(0.25);
  after(life, 200, 5, strip);
  expect(look.uSway.value.y).toBeLessThan(20 * Math.PI);
  expect(look.uSway.value.x).toBeCloseTo(1);
});

/** Lets so many seconds pass for the skies. */
function wait(skies: Skies, seconds: number, due: number, how: { inside?: number; staged?: boolean } = {}): readonly number[] {
  for (let passed = 0; passed < seconds; passed += FRAME) skies.step(due, FRAME, how);
  return skies.down;
}

test('lets the noon down a while after it is due, and the evening only after the noon', () => {
  const skies = new Skies();
  expect(wait(skies, 60, 0)).toEqual([0, 0]);
  expect(wait(skies, 2.5, 1)).toEqual([0, 0]);
  const [halfway] = wait(skies, 4, 1);
  expect(halfway).toBeGreaterThan(0.3);
  expect(halfway).toBeLessThan(0.7);
  expect(wait(skies, 6, 1)).toEqual([1, 0]);
  // Both are due at once: one at a time, and with a rest between them.
  const both = new Skies();
  const [noon, evening] = wait(both, 8, 2);
  expect(noon).toBeGreaterThan(0.5);
  expect(evening).toBe(0);
  expect(wait(both, 6, 2)).toEqual([1, 0]);
  expect(wait(both, 12, 2)).toEqual([1, 1]);
});

test('brings the sandbags up over the edge of a cloth as it lands', () => {
  const skies = new Skies();
  wait(skies, 3 + 3, 1);
  // Not half-way down yet: the bags have not set out.
  expect(skies.up[0]).toBe(0);
  wait(skies, 4, 1);
  expect(skies.down[0]).toBeCloseTo(1, 2);
  expect(skies.up[0]).toBeGreaterThan(0.7);
  expect(skies.up[0]).toBeLessThan(0.95);
  wait(skies, 1.5, 1);
  expect(skies.up[0]).toBe(1);
});

test('never moves a cloth by more than a hand in one frame, so that nothing jumps', () => {
  const skies = new Skies();
  let before = 0;
  let furthest = 0;
  for (let passed = 0; passed < 14; passed += FRAME) {
    skies.step(1, FRAME);
    furthest = Math.max(furthest, skies.down[0]! - before);
    before = skies.down[0]!;
  }
  expect(before).toBe(1);
  expect(furthest).toBeLessThan(0.004);
});

test('lets a cloth run a hand past its place and pulls it back, as cloth on ropes settles', () => {
  const skies = new Skies();
  let lowest = 0;
  for (let passed = 0; passed < 14; passed += FRAME) {
    skies.step(1, FRAME);
    lowest = Math.max(lowest, skies.down[0]!);
  }
  // A fifth of a metre on a way of more than twenty.
  expect(lowest).toBeGreaterThan(1.005);
  expect(lowest).toBeLessThan(1.01);
  expect(skies.down[0]).toBe(1);
});

test('waits while the player sits in the carriage or a scene is on, and hurries if they take a seat meanwhile', () => {
  const skies = new Skies();
  expect(wait(skies, 30, 1, { inside: 1 })).toEqual([0, 0]);
  expect(wait(skies, 30, 1, { staged: true })).toEqual([0, 0]);
  // Back in the shed the wait begins again, and then it comes.
  expect(wait(skies, 2, 1)).toEqual([0, 0]);
  expect(wait(skies, 2, 1)[0]).toBeGreaterThan(0);
  // From the seat its edge must never show: it is down before the camera is.
  expect(wait(skies, 0.9, 1, { inside: 0.1 })[0]).toBeCloseTo(1, 2);
});

test('shows a loaded game with the sky it had, and a new run in the morning', () => {
  const skies = new Skies();
  skies.step(2, FRAME, { loaded: true });
  expect(skies.down).toEqual([1, 1]);
  skies.step(1, FRAME, { loaded: true });
  expect(skies.down).toEqual([1, 0]);
  // A scene that begins a new run without loading anything.
  skies.step(0, FRAME);
  expect(skies.down).toEqual([0, 0]);
});

test('calls for the noon when the Undercroft is open and for the evening when the strip is joined', () => {
  const life = new HallLife();
  const strip = belt(0);
  const open = { ...WORKS, shut: false } as Works;
  life.sync(game(strip), WORKS, LATER, FRAME);
  expect(life.skies.down).toEqual([0, 0]);
  life.sync(game(strip), open, LATER, FRAME);
  expect(life.skies.down).toEqual([1, 0]);
  strip.joined = true;
  life.sync(game(strip), open, LATER, FRAME);
  expect(life.skies.down).toEqual([1, 1]);
});

test('lets the evening down after the splice has been staged, not during it, and does not take the end of the scene for a loaded game', () => {
  const life = new HallLife();
  const open = { ...WORKS, shut: false } as Works;
  const real = belt(5);
  life.sync(game(real), open, NEXT, FRAME);
  expect(life.skies.down).toEqual([1, 0]);

  // In the rules the strip is joined at once. The scene shows a state of its own in which that is still to come.
  real.joined = true;
  const held = belt(0);
  const scene = { state: game(held) };
  for (let passed = 0; passed < 20; passed += FRAME) life.sync(scene.state, open, NEXT, FRAME, 0, scene, game(real));
  expect(life.skies.down).toEqual([1, 0]);
  // The works stood still in it, and what hangs has settled rather than stopped dead.
  expect(life.shake).toBeGreaterThan(0);
  expect(life.shake).toBeLessThan(0.1);

  life.sync(game(real), open, NEXT, FRAME);
  expect(life.skies.down).toEqual([1, 0]);
  for (let passed = 0; passed < 2.5; passed += FRAME) life.sync(game(real), open, NEXT, FRAME);
  expect(life.skies.down[1]).toBe(0);
  for (let passed = 0; passed < 9.5; passed += FRAME) life.sync(game(real), open, NEXT, FRAME);
  expect(life.skies.down[1]).toBe(1);
});
