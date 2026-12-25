import { expect, test } from 'vitest';
import { TICKS_PER_SECOND } from '../sim/index.ts';
import type { Strip } from '../sim/index.ts';
import { look } from '../techart/style/poster-material.ts';
import { HallLife } from './hall-life.ts';

const FRAME = 1 / 60;
const belt = (cellsPerSecond: number) => ({ moved: cellsPerSecond / TICKS_PER_SECOND }) as Strip;
/** The frame after the last one, and a frame after time was wound on. */
const NEXT = { now: 0, passed: FRAME * TICKS_PER_SECOND };
const LATER = { now: 0, passed: 400 };

/** Lets so many seconds pass at a belt speed, and says how hard things swing then. */
function after(life: HallLife, seconds: number, cellsPerSecond: number, strip = belt(0)): number {
  strip.moved = cellsPerSecond / TICKS_PER_SECOND;
  for (let passed = 0; passed < seconds; passed += FRAME) life.sync(strip, NEXT, FRAME);
  return life.shake;
}

test('whoever opens the game or loads a save finds everything swinging already', () => {
  const life = new HallLife();
  life.sync(belt(5), NEXT, FRAME);
  expect(life.shake).toBeCloseTo(1);
  const loaded = belt(0);
  life.sync(loaded, NEXT, FRAME);
  expect(life.shake).toBe(0);
  // Time is wound on without a frame, as the screenshot scripts do.
  loaded.moved = 5 / TICKS_PER_SECOND;
  life.sync(loaded, LATER, FRAME);
  expect(life.shake).toBeCloseTo(1);
});

test('starts late when the belt starts, and settles late when it stops', () => {
  const life = new HallLife();
  const strip = belt(0);
  life.sync(strip, NEXT, FRAME);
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
  life.sync(strip, NEXT, 3600);
  expect(look.uSway.value.y).toBeCloseTo(0.25);
  after(life, 200, 5, strip);
  expect(look.uSway.value.y).toBeLessThan(20 * Math.PI);
  expect(look.uSway.value.x).toBeCloseTo(1);
});
