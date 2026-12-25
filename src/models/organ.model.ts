/**
 * The case of the steam organ, with a socket for each of its six boilers, a warm fire door and one big dial. The dial's
 * needle shows how much of the steam is used. `amount` is that share.
 *
 * The origin is the middle of its front edge on the ground.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { arc } from './parts/ironwork.ts';
import { shapeOf } from './parts/gears.ts';
import { ORGAN } from './parts/organ-measures.ts';
import type { BuildModel } from './types.ts';

const { width, depth, height, pipes, pipe, gauge } = ORGAN;
const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);
const disc = (radius: number, sides = 40) => shapeOf(arc(0, 0, radius, 0, 360, sides).slice(0, -1));

function box(): BufferGeometry {
  const half = width / 2;
  const middle = -depth / 2;
  /** How high the back of the case stands behind each place, a step under what will hide it. */
  const crest: [number, number][] = [[-half, 0], [half, 0], ...curve([[half, 6.6], [2.4, 7.4], [1.2, 10.6], [0.35, 13.3], [0, 13.6], [-1.1, 11], [-2.4, 7], [-half, 6.2]], 5)];
  return join(
    ink(block(width + 0.7, 0.5, depth + 0.6, { bevel: 0.1 }).translate(0, 0, middle), 'bottle', { tone: -0.1 }),
    ink(block(width, height - 0.4, depth, { bevel: 0.1 }).translate(0, 0.4, middle), 'bottle', { tone: 0.05 }),
    ink(block(width + 0.5, 0.36, depth + 0.4, { bevel: 0.12 }).translate(0, height - 0.1, middle), 'bottle', { tone: 0.25 }),
    // The empty sockets: brass rings around the dark.
    ...pipes.flatMap(({ x }) => [
      ink(turned([[pipe.radius + 0.02, 0], [pipe.radius + 0.12, 0], [pipe.radius + 0.12, 0.14], [pipe.radius + 0.02, 0.2]], 24).translate(x, height + 0.24, pipe.z), 'brass'),
      ink(turned([[0, 0.02], [pipe.radius + 0.04, 0.03]], 24).translate(x, height + 0.25, pipe.z), 'navy'),
    ]),
    // Two towers and the crest between them say what is still missing.
    ink(plate(crest, 0.18, { bevel: 0.04 }).translate(0, height, -depth + 0.15), 'dusk', { tone: 0.12 }),
    ...[-1, 1].flatMap((side) => [
      ink(block(0.62, 6.4, 0.7, { bevel: 0.1 }).translate(side * (half - 0.3), height, -depth + 0.7), 'bottle', { tone: 0.12 }),
      ink(block(0.9, 0.3, 0.98, { bevel: 0.1 }).translate(side * (half - 0.3), height + 6.3, -depth + 0.7), 'bottle', { tone: 0.3 }),
      ink(turned([[0.12, 0], [0.32, 0.16], [0.36, 0.42], [0.2, 0.7], [0.06, 0.9], [0, 1.2]], 16).translate(side * (half - 0.3), height + 6.6, -depth + 0.7), 'brass'),
    ]),
    // The dial, and beside it the two doors of the fire.
    ink(along(turned([[gauge.radius, 0], [gauge.radius + 0.18, 0.02], [gauge.radius + 0.18, 0.18], [gauge.radius + 0.06, 0.26], [gauge.radius, 0.2]], 48)).translate(gauge.x, gauge.y, 0), 'brass', { tone: 0.1 }),
    ink(plate(disc(gauge.radius + 0.02), 0.12, { bevel: 0.02 }).translate(gauge.x, gauge.y, 0.02), 'signal'),
    ink(plate([...arc(0, 0, 0.98, 90 - 57, 90 - 126, 8), ...arc(0, 0, 0.72, 90 - 126, 90 - 57, 8)], 0.04, { bevel: 0.01 }).translate(gauge.x, gauge.y, 0.1), 'vermilion'),
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = gauge.from + ((gauge.to - gauge.from) * i) / 8;
      return ink(block(0.07, i % 4 === 0 ? 0.3 : 0.18, 0.04, { bevel: 0.01 }).translate(0, 0.66, 0.1).rotateZ(-angle).translate(gauge.x, gauge.y, 0), 'navy');
    }),
    ...[-1, 1].flatMap((side) => [
      ink(plate([[-0.52, 0], [0.52, 0], ...arc(0, 0.72, 0.52, 0, 180, 10)], 0.16, { bevel: 0.05 }).translate(1.75 + side * 0.72, 1.02, 0.04), 'bottle', { tone: 0.3 }),
      ink(plate([[-0.36, 0.14], [0.36, 0.14], ...arc(0, 0.72, 0.36, 0, 180, 10)], 0.06, { bevel: 0.02 }).translate(1.75 + side * 0.72, 1.02, 0.13), 'glow'),
      ...[-0.15, 0.15].map((x) => ink(block(0.07, 0.95, 0.06, { bevel: 0.015 }).translate(1.75 + side * 0.72 + x, 1.14, 0.17), 'navy')),
    ]),
  );
}

function needle(): BufferGeometry {
  return join(
    ink(plate([[-0.05, -0.28], [0.05, -0.28], [0.07, 0], [0.02, 0.86], [-0.02, 0.86], [-0.07, 0]], 0.05, { bevel: 0.015 }), 'vermilion'),
    ink(along(turned([[0.14, 0], [0.14, 0.05], [0.08, 0.1], [0, 0.1]], 16)), 'brass'),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'case', material: 'solid', castsShadow: false, geometry: box() },
    { name: 'needle', material: 'solid', castsShadow: false, position: new Vector3(gauge.x, gauge.y, 0.17), geometry: needle() },
  ],
});

export default build;
