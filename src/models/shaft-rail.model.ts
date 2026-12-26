/** For the model room: the rail that carries a line shaft, two bays of it on two posts. In the shed it belongs to `stage-frame`. */
import { block, ink, join } from './kit.ts';
import { BAY, RAIL } from './measures.ts';
import { rails } from './parts/runs.ts';
import type { BuildModel } from './types.ts';

export const BAYS = 2;
/** The drum turns between the rail and where the strip would be, and the flywheel in front of it. */
const FLOOR = -2.7;
const Z = RAIL.z + 0.2;

const build: BuildModel = () => {
  const long = BAYS * BAY;
  // The second half of them is the rail in front.
  const both = rails(0, 1, 0, long);
  const under = RAIL.foot - 0.42;
  return {
    class: 'fixture',
    parts: [{
      name: 'rail',
      material: 'solid',
      geometry: join(
        ...both.slice(both.length / 2),
        ...[BAY * 0.55, long - BAY * 0.55].flatMap((x) => [
          ink(block(0.34, under - FLOOR, 0.34, { bevel: 0.06 }).translate(x, FLOOR, Z), 'bottle', { tone: -0.05 }),
          ink(block(1, 0.3, 1.5, { bevel: 0.09, taper: 0.8 }).translate(x, FLOOR, Z), 'bottle', { tone: 0.15 }),
        ]),
      ),
    }],
  };
};

export default build;
