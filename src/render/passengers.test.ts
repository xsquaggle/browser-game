import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { CARRIAGE_SIZE } from '../models/parts/train-parts.ts';
import { Simulation } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { Passengers } from './passengers.ts';
import { worksOf } from './works.ts';

/** How many draw calls the people cost, seen from `z` metres in front of the first carriage's middle. */
function callsFrom(z: number, carriages: number): number {
  const state = structuredClone(new Simulation().state) as SimState;
  state.levels.carriage = carriages - 1;
  const parent = new Object3D();
  const works = worksOf(state);
  const { min, max } = works.carriage;
  const eye = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 + z };
  new Passengers(parent).sync(state, [], works, { now: 0, passed: 0 }, 0, eye);
  return parent.children.filter(({ visible }) => visible).length;
}

describe('the passengers', () => {
  it('cost one draw call inside, however many carriages there are', () => {
    expect(callsFrom(0, 1)).toBe(1);
    expect(callsFrom(0, 3)).toBe(1);
  });

  it('cost one draw call per carriage from outside, near and far', () => {
    expect(callsFrom(CARRIAGE_SIZE.width, 3)).toBe(3);
    expect(callsFrom(40, 3)).toBe(3);
  });
});
