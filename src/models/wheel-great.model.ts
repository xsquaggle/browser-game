/**
 * The Great Wheel, the emblem of the game: it carries the land over from day to night. See
 * parts/wheels.ts.
 */
import { WHEEL_RADIUS } from './measures.ts';
import { drivingWheel } from './parts/wheels.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'wheel', material: 'solid', geometry: drivingWheel({ radius: WHEEL_RADIUS.great, half: 3.18, spokes: 15, dogs: 2, rim: 0.62, hub: 1.15 }) }],
});

export default build;
