/**
 * The mountain strip's own works, bought second-hand: two stands for its wheels and a girder for each
 * run. Another maker, another paint, and it comes with the wheels already on. It is slid in from
 * the right, behind everything.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate, rod, turned } from './kit.ts';
import { MOUNTAIN_WIDTH, WHEEL_RADIUS } from './measures.ts';
import { LEVEL, MOUNTAINS_Z, RUN, SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

/** Close to the wheels, because the hoists' carts go past in front. */
const HALF = MOUNTAIN_WIDTH / 2 + 0.62;
const AXLE = LEVEL.stage - WHEEL_RADIUS.great;

/** A lattice girder along the run, under upright land and over hanging land. */
function girder(top: number, side: 1 | -1): BufferGeometry[] {
  const z = side * (MOUNTAIN_WIDTH / 2 + 0.1);
  const [high, low] = [top, top - 0.95];
  const pieces = [high, low].map((y) => ink(block(RUN + 0.5, 0.2, 0.3, { bevel: 0.04 }).translate(RUN / 2, y - 0.1, z), 'timber', { tone: -0.15 }));
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const [x0, x1] = [(RUN * i) / steps, (RUN * (i + 1)) / steps];
    pieces.push(ink(rod([[x0, low, z], [(x0 + x1) / 2, high - 0.1, z], [x1, low, z]], 0.07, { sides: 4 }), 'timber', { tone: -0.4 }));
  }
  return pieces;
}

/** One pair of legs, crossed at the axle like a saw horse. */
function horse(x: number, side: 1 | -1): BufferGeometry[] {
  const z = side * HALF;
  const down = SHED.cellar - AXLE;
  const leg = (lean: 1 | -1) => plate([[-0.34, 0.75], [0.34, 0.75], [lean * 4.6 + 0.4, down], [lean * 4.6 - 0.4, down]].reverse() as [number, number][], 0.28, { bevel: 0.05 });
  return [
    ink(leg(1).translate(x, AXLE, z - 0.02), 'timber', { tone: -0.2 }),
    ink(leg(-1).translate(x, AXLE, z + 0.02), 'timber', { tone: -0.2 }),
    ink(block(6.6, 0.42, 0.3, { bevel: 0.06 }).translate(x, SHED.cellar + 5, z), 'timber', { tone: -0.35 }),
    ink(turned([[0.5, 0], [0.5, 0.2], [0.36, 0.3], [0, 0.3]], 20).rotateX((side * Math.PI) / 2).translate(x, AXLE, z + side * 0.14), 'brass', { tone: 0.12 }),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'frame',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        ...([1, -1] as const).flatMap((side) => [
          ...girder(LEVEL.stage - 0.36, side),
          ...girder(LEVEL.back + 1.32, side),
          ...horse(0, side),
          ...horse(RUN, side),
          // Slender posts between the stands.
          ...[13.4, 26.6].map((x) => ink(block(0.3, LEVEL.stage - 1.3 - SHED.cellar, 0.3, { bevel: 0.05 }).translate(x, SHED.cellar, side * (MOUNTAIN_WIDTH / 2 + 0.1)), 'timber', { tone: -0.35 })),
        ]),
      ).translate(0, 0, MOUNTAINS_Z),
    },
  ],
});

export default build;
