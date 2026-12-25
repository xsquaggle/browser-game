import { expect, test } from 'vitest';
import { placeSlip } from './slip-place.ts';

const page = { width: 1600, height: 900 };
const slip = { width: 400, height: 46 };

test('hangs above whoever speaks, and points at them', () => {
  const { left, top, tail, along } = placeSlip(slip, { x: 700, y: 400, visible: true }, page, []);
  expect(tail).toBe('bottom');
  expect(left + along).toBe(700);
  expect(top + slip.height).toBeLessThan(400);
});

test('still points at somebody close to the edge', () => {
  const { left, along } = placeSlip(slip, { x: 1560, y: 400, visible: true }, page, []);
  expect(left + slip.width).toBeLessThan(page.width);
  expect(left + along).toBe(1560);
});

test('goes to the side of the speaker where another paper hangs above', () => {
  const at = { x: 1460, y: 125, visible: true };
  const pass = { left: 1320, top: 29, width: 250, height: 50 };
  const { left, tail } = placeSlip(slip, at, page, [pass]);
  expect(tail).toBe('right');
  expect(left + slip.width).toBeLessThan(at.x);
});

test('comes in from the edge if the speaker is not in the picture', () => {
  expect(placeSlip(slip, { x: -300, y: 2000, visible: false }, page, [])).toMatchObject({ tail: 'left', top: 450 });
  const { left, tail } = placeSlip(slip, { x: 2100, y: -50, visible: false }, page, []);
  expect(tail).toBe('right');
  expect(left + slip.width).toBeLessThan(page.width);
});

test('is said above the speaker even where nothing is free', () => {
  expect(placeSlip(slip, { x: 700, y: 400, visible: true }, page, [{ left: 0, top: 0, ...page }]).tail).toBe('bottom');
});
