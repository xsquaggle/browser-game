/** A broad tree in autumn: one big cloud with a small low on one side and a smaller one higher on the other, on a bent trunk. */
import { ink, join, rod } from './kit.ts';
import { ball } from './parts/foliage.ts';
import type { BuildModel } from './types.ts';

/** The big one carries the outline, so it gets the most triangles. */
const CROWN = [
  { x: 0.04, y: 1.0, z: 0, radius: 0.47, across: 24, down: 12 },
  { x: -0.4, y: 0.77, z: 0.12, radius: 0.28, across: 15, down: 7 },
  { x: 0.46, y: 0.96, z: -0.1, radius: 0.2, across: 13, down: 7 },
];

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join(
        ink(rod([[0.05, -0.16, 0], [-0.03, 0.22, 0.01], [0.04, 0.7, 0]], 0.065, { sides: 6, steps: 3, bend: true }), 'plum'),
        ...CROWN.map(({ x, y, z, radius, across, down }) =>
          ink(ball(x, y, z, radius, across, down), 'rust', { tone: (at) => ((at.y - y) / radius) * 0.32 })),
      ),
    },
  ],
  far: join(
    ink(rod([[0.0, -0.16, 0], [0.0, 0.7, 0]], 0.075, { sides: 3 }), 'plum'),
    ink(ball(0.04, 1.0, 0, 0.48, 7, 5), 'rust', { tone: (at) => (at.y - 1.0) * 0.6 }),
    ink(ball(-0.41, 0.77, 0.12, 0.28, 4, 3), 'rust'),
    ink(ball(0.46, 0.96, -0.1, 0.2, 4, 3), 'rust', { tone: 0.2 }),
  ),
});

export default build;
