/**
 * The rails of the return run. Until the splice they lie on the cellar floor, where one takes them
 * for old iron. Then they slide up their posts into their place under the works. They bring a rail with them for the night
 * carriage, which hangs in front of this run.
 */
import { Vector3 } from 'three';
import { block, ink, join, turned } from './kit.ts';
import { nightRail } from './parts/night-rail.ts';
import { POSTS, POST_Z, crossBeams, rails } from './parts/runs.ts';
import { LEVEL } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

/** How far under its place it lies on the floor. Its animation repeats this. */
export const LOW = 5.6;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'frame',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, -LOW, 0),
      geometry: join(
        ...rails(LEVEL.back, -1),
        ...crossBeams(LEVEL.back, -1),
        ...nightRail(LEVEL.back),
        // Collars around the posts, on which the frame slides.
        ...POSTS.flatMap((x) => [
          ink(block(0.7, 0.9, 0.7, { bevel: 0.08 }).translate(x, LEVEL.back + 0.35, POST_Z), 'vermilion'),
          ink(turned([[0.2, 0], [0.2, 0.1], [0.1, 0.18], [0, 0.18]], 12).rotateX(Math.PI / 2).translate(x, LEVEL.back + 0.8, POST_Z + 0.35), 'brass', { tone: 0.12 }),
        ]),
      ),
    },
  ],
});

export default build;
