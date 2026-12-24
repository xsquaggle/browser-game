/** A fir: three heavy skirts, one over the other, that hang down in points. */
import type { BufferGeometry } from 'three';
import { ink, join, rod, turned } from './kit.ts';
import { bend, reshape, trunk } from './parts/foliage.ts';
import type { BuildModel } from './types.ts';

const POINTS = 5;
const lean = bend(0.045, 0.02);

/** Points of one skirt lie over the gaps of the one below, so `turn` differs. */
function skirt(y: number, radius: number, height: number, turn: number, sides: number): BufferGeometry {
  const cloth = turned([
    [radius * 0.3, y + height * 0.14],
    [radius * 0.96, y - 0.045],
    [radius, y],
    [radius * 0.6, y + height * 0.27],
    [radius * 0.27, y + height * 0.64],
    [0, y + height],
  ], sides);
  const shape = reshape(cloth, (at) => {
    const out = Math.hypot(at.x, at.z) / radius;
    const wave = Math.cos((Math.atan2(at.z, at.x) + turn) * POINTS);
    at.y -= 0.07 * wave * out ** 3;
    const wider = 1 + 0.05 * wave * out ** 3;
    at.x *= wider;
    at.z *= wider;
    lean(at);
  });
  // Shade gathers under the skirt above.
  return ink(shape, 'pine', { tone: (at) => 0.16 - 0.95 * Math.max(0, (at.y - y) / height - 0.4) });
}

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join(
        trunk(0.5, 0.075, 7),
        skirt(0.34, 0.56, 0.78, 0, 30),
        skirt(0.76, 0.44, 0.7, 0.63, 30),
        ink(skirt(1.15, 0.31, 0.74, 0.2, 25), 'pine', { tone: 0.14 }),
      ),
    },
  ],
  far: join(
    ink(rod([[0, -0.16, 0], [0, 0.4, 0]], 0.1, { sides: 3 }), 'plum'),
    ...[[0.32, 0.56, 0.8], [0.74, 0.45, 0.72], [1.14, 0.32, 0.74]].map(([y, radius, height]) =>
      ink(reshape(turned([[radius! * 0.3, y! + 0.1], [radius!, y! - 0.02], [radius! * 0.4, y! + height! * 0.42], [0, y! + height!]], 5), lean), 'pine', {
        tone: (at) => 0.16 - 0.95 * Math.max(0, (at.y - y!) / height! - 0.4),
      })),
  ),
});

export default build;
