import { Euler, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { getModel } from '../models/registry.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { demoInput } from './demo.ts';
import { idleInput } from './motion.ts';

/** Where the Planter's trees are, and how tall next to how they rest. */
function trees(input: AnimationInput) {
  return getModel('planter').parts.filter(({ name }) => name.startsWith('tree-')).map(({ name, position }) => {
    const pose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3(1, 1, 1) };
    getAnimation('planter')[name]!(pose, input);
    return { at: pose.position.add(position!), tall: pose.scale.y };
  });
}

it('keeps each tree of the Planter on its point when the star turns on', () => {
  const planted = new Set<number>();
  for (let strike = 1; strike <= 10; strike++) {
    // Eight cells a second, a strike on every second one.
    const [before, after] = [-1e-6, 1e-6].map((late) => trees(demoInput(strike / 4 + late)));
    for (const [i, { at, tall }] of before!.entries()) {
      if (after![i]!.tall < 0.01) planted.add(i);
      else {
        expect(at.distanceTo(after![i]!.at), `tree ${i} at strike ${strike}`).toBeLessThan(0.01);
        expect(after![i]!.tall).toBeCloseTo(tall, 2);
      }
    }
  }
  expect(planted.size).toBe(5);
});

it('rests while there is no peg, and works on as before when there is one again', () => {
  const pegs = [true, false, true];
  // A section takes a second.
  const at = (seconds: number) => demoInput(seconds, pegs);
  expect([0.5, 1.5, 2.5, 3.5, 4.5].map((seconds) => at(seconds).working)).toEqual([1, 0, 1, 1, 0]);
  expect(at(0.9).striking).toBe(0);
  expect(at(1.9).striking).toBe(1);
  expect(at(1.7).cellsSinceStrike).toBeCloseTo(1.7 * 8 - 6);
  // Four strikes in each section with a peg. The one at the very start does not count.
  expect([0.99, 1.99, 2.99, 3.99].map((seconds) => at(seconds).strikes)).toEqual([3, 3, 7, 11]);
});

it('ends its stroke and rests once it is switched off', () => {
  const at = (seconds: number) => demoInput(seconds, [true], 2.2);
  // It was on its way to the strike at 2.25.
  expect(at(2.24).striking).toBe(1);
  expect(at(2.26).cellsSinceStrike).toBeCloseTo(0.08);
  expect(at(9).cellsSinceStrike).toBeCloseTo((9 - 2.25) * 8);
  expect([2.1, 2.4, 2.7, 9].map((seconds) => at(seconds).working)).toEqual([1, expect.closeTo(0.5), 0, 0]);
  expect([2.5, 9, 60].map((seconds) => at(seconds).striking + at(seconds).strikes)).toEqual([9, 9, 9]);
});

it('strikes on every second cell with all pegs in', () => {
  for (const seconds of [0, 0.3, 1.01, 7.77, 60.4]) {
    const { strikes, cellsSinceStrike, working, striking } = demoInput(seconds);
    expect({ strikes, working }).toEqual({ strikes: Math.floor(seconds * 4), working: 1 });
    expect(cellsSinceStrike).toBeCloseTo((seconds * 8) % 2, 9);
    expect(striking).toBe((seconds * 8) % 2 >= 1 ? 1 : 0);
  }
});

it('shows a Planter that never struck as it was modelled', () => {
  for (const { tall } of trees(idleInput())) expect(tall).toBeCloseTo(1, 5);
});
