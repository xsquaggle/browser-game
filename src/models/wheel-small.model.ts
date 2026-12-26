/** The small wheel, at the left-hand ends of the runs. See parts/wheels.ts. */
import { WHEEL_RADIUS } from './measures.ts';
import { drivingWheel } from './parts/wheels.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { turn: 14 },
  parts: [{ name: 'wheel', material: 'solid', geometry: drivingWheel({ radius: WHEEL_RADIUS.small, half: 3.18, spokes: 9, dogs: 2, rim: 0.36, hub: 0.46 }) }],
});

export default build;
