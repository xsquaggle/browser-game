/** For the model room: a foot for the arm of a hoist, which is bolted to the machines' rail in the shed. It has the origin of `hoist`. */
import { MAST } from './hoist.model.ts';
import { block, ink, join } from './kit.ts';
import { HOIST_RAIL, WHEEL } from './parts/hoist-measures.ts';
import type { BuildModel } from './types.ts';

/** The mast, seen from the rope. The cart hangs beside it, over the middle of the foot. */
const mast = MAST.z - HOIST_RAIL.z;
const TOP = MAST.foot - 0.1;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'foot',
    material: 'solid',
    geometry: join(
      ink(block(0.46, 0.62, 0.5, { bevel: 0.06, taper: 0.8 }).translate(-WHEEL, TOP, mast), 'bottle', { tone: 0.1 }),
      ink(block(1.7, 0.24, 2.1, { bevel: 0.08 }).translate(-WHEEL + 0.25, TOP - 0.22, mast - 0.55), 'bottle', { tone: 0.15 }),
    ),
  }],
});

export default build;
