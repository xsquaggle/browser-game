/**
 * The Great Wheel, the emblem of the game: it carries the land over from day to night. See
 * parts/wheels.ts.
 */
import { WHEEL_RADIUS } from './measures.ts';
import { drivingWheel } from './parts/wheels.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { turn: 5 },
  parts: [
    {
      name: 'wheel',
      material: 'solid',
      // The game begins with the weight to the right, where the train does not cover it.
      geometry: drivingWheel({ radius: WHEEL_RADIUS.great, half: 3.18, spokes: 15, dogs: 2, dog: { high: 0.34, deep: 0.28 }, rim: 0.62, hub: 1.15, hidden: 'far' }).rotateZ(-Math.PI / 2),
    },
  ],
});

export default build;
