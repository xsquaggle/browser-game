/**
 * What carries the two runs of the Undercroft: rails and cross beams for the floor run, on which land
 * stands, and for the ceiling run, from which it hangs. They hang from the posts of the stage frame.
 */
import { join } from './kit.ts';
import { POSTS, crossBeam, rails } from './parts/runs.ts';
import { LEVEL } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'frame',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        ...rails(LEVEL.floor, 1),
        ...rails(LEVEL.ceiling, -1),
        ...POSTS.flatMap((x) => [crossBeam(x, LEVEL.floor, 1), crossBeam(x, LEVEL.ceiling, -1)]),
      ),
    },
  ],
});

export default build;
