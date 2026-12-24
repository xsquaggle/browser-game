/** Four ropes from the crane's hook to the corners of a machine. Same origin as the machine it carries. */
import { ink, join, rod, turned } from './kit.ts';
import { RAIL } from './measures.ts';
import { CRANE } from './parts/crane-measures.ts';
import type { BuildModel } from './types.ts';

/** Where the shackles hold the machine's two gateways. */
const HOLD = { x: 0.85, y: 4.28 } as const;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'ropes',
      material: 'solid',
      geometry: join(
        ink(turned([[0.2, -0.3], [0.3, -0.24], [0.3, 0.24], [0.2, 0.3], [0.13, 0.24], [0.13, -0.24], [0.2, -0.3]], 14).rotateX(Math.PI / 2).translate(0, CRANE.eye - 0.3, 0), 'brass', { tone: 0.12 }),
        ...[-1, 1].flatMap((side) =>
          [-1, 1].flatMap((end) => [
            ink(rod([[0, CRANE.eye - 0.4, side * 0.2], [end * HOLD.x, HOLD.y, side * RAIL.z]], 0.07, { sides: 6 }), 'timber', { tone: 0.1 }),
            ink(turned([[0, -0.16], [0.16, -0.1], [0.16, 0.12], [0, 0.2]], 10).translate(end * HOLD.x, HOLD.y, side * RAIL.z), 'brass', { tone: 0.12 }),
          ]),
        ),
      ),
    },
  ],
});

export default build;
