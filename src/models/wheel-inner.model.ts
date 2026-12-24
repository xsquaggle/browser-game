/**
 * The inner wheel. Land rides on the inside of it, facing the axle, so it is a ring without
 * spokes. See parts/wheels.ts.
 */
import { WHEEL_RADIUS } from './measures.ts';
import { ringWheel } from './parts/wheels.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'wheel', material: 'solid', geometry: ringWheel({ radius: WHEEL_RADIUS.inner, half: 2.88, spokes: 0, dogs: 2, rim: 0.5, hub: 0 }) }],
});

export default build;
