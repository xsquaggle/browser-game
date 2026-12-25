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

it('shows a Planter that never struck as it was modelled', () => {
  for (const { tall } of trees(idleInput())) expect(tall).toBeCloseTo(1, 5);
});
