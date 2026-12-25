import { Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACES } from '../models/parts/cast.ts';
import { CARRIAGE_SIZE, windowPlaces } from '../models/parts/train-parts.ts';
import { getModel } from '../models/registry.ts';
import { Simulation } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import { Feelings } from './feelings.ts';
import { lookForModel } from './looks.ts';
import { idleInput } from './motion.ts';
import { leanOut, Passengers, STACKED } from './passengers.ts';
import { Rig } from './rig.ts';
import { CARRIAGE, worksOf } from './works.ts';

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

  it('wave in front of the carriage, never through its wall, and the wind takes their handkerchiefs to the tail', () => {
    const state = structuredClone(new Simulation().state) as SimState;
    state.levels.carriage = 2;
    const works = worksOf(state);
    const feelings = new Feelings();
    feelings.sync(state, [], 0, { atWindows: true });
    const { width, tall, height } = CARRIAGE_SIZE.window;
    const middle = (works.carriage.min.x + works.carriage.max.x) / 2;
    const input = Object.assign(idleInput(), { mood: 'farewell', moodBefore: 'farewell' });
    const at = new Vector3();
    let past = 0;
    for (const person of feelings.people.filter(({ waves }) => waves)) {
      const look = lookForModel(FACES[person.hat]);
      const { parts } = getModel(look.model);
      const rig = new Rig(parts, getAnimation(look.animation!));
      const place = leanOut(person, works, STACKED[person.floor]!);
      const pane = { x: middle + windowPlaces[Math.floor(person.seat / 2)]!, y: works.stage.y + CARRIAGE.floor + STACKED[person.floor]!.y + height };
      input.phase = person.phase;
      for (input.time = 0; input.time < 6; input.time += 0.15) {
        rig.pose(place, input);
        parts.forEach(({ name, geometry }, i) => {
          if (!name.startsWith('handkerchief')) return;
          if (name === 'handkerchief') expect(at.setFromMatrixColumn(rig.poses[i]!, 1).normalize().x).toBeGreaterThan(0.6);
          const corners = geometry.getAttribute('position');
          for (let k = 0; k < corners.count; k++) {
            at.fromBufferAttribute(corners, k).applyMatrix4(rig.poses[i]!);
            if (Math.abs(at.x - pane.x) < width / 2 && Math.abs(at.y - pane.y) < tall / 2) continue;
            past = Math.max(past, at.x - pane.x - width / 2);
            if (at.z < CARRIAGE.z + CARRIAGE_SIZE.width / 2 + 0.03) throw new Error(`The ${person.hat} of carriage ${person.floor} waves through the wall`);
          }
        });
      }
    }
    // Over the red between two windows, where white shows best.
    expect(past).toBeGreaterThan(0.4);
  });
});
