/**
 * What the mountains hang from while they are let down: four ropes from the roof to the corners of their frame, each
 * with a brass eye. The origin is that of the house.
 */
import { Vector3 } from 'three';
import { block, ink, join, rod } from './kit.ts';
import { MOUNTAIN_WIDTH } from './measures.ts';
import { ring } from './parts/ironwork.ts';
import { LEVEL, MOUNTAINS_Z, RUN } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

/** Where the ropes begin, up in the dark. */
const ROOF = 27;
/** On top of the girders under the land. */
const EYE = LEVEL.stage - 0.3;
const CORNERS = [1.2, RUN - 1.2].flatMap((x) => [-1, 1].map((side) => [x, MOUNTAINS_Z + side * (MOUNTAIN_WIDTH / 2 + 0.35)] as const));

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'ropes', material: 'solid', castsShadow: false, position: new Vector3(0, ROOF, 0), geometry: join(...CORNERS.map(([x, z]) => ink(rod([[x, 0, z], [x, -1, z]], 0.09, { sides: 6 }), 'timber'))) },
    {
      name: 'eyes',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, EYE, 0),
      geometry: join(...CORNERS.flatMap(([x, z]) => [
        ink(ring(0.55, 0.3, 0.26, 18, 0.05).translate(x, 0.55, z), 'brass', { tone: 0.12 }),
        ink(block(0.8, 0.3, 0.5, { bevel: 0.05 }).translate(x, -0.12, z), 'brass', { tone: -0.1 }),
      ])),
    },
  ],
});

export default build;
