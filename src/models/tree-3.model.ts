/** A poplar: a tall flame with three tongues that lick upwards, the other way round from the fir. */
import type { BufferGeometry } from 'three';
import { curve, ink, join, turned } from './kit.ts';
import { bend, reshape, trunk } from './parts/foliage.ts';
import type { BuildModel } from './types.ts';

const TOP = 1.78;
/** Where each tongue starts, how long and how thick it is, and which way it faces. */
const TONGUES = [
  { y: 0.24, length: 0.93, thick: 0.25, turn: 0.5 },
  { y: 0.27, length: 1.1, thick: 0.24, turn: 2.7 },
  { y: 0.25, length: 0.78, thick: 0.25, turn: 4.7 },
];
const lean = bend(-0.035, 0.015);
/** Never as light as light grass, and darker still at the foot. */
const tone = (at: { y: number }): number => -0.36 + 0.3 * Math.min(1, at.y);

function core(steps: number, sides: number): BufferGeometry {
  return turned(curve([[0, 0.24], [0.19, 0.42], [0.26, 0.86], [0.17, 1.32], [0, TOP]], steps), sides);
}

function tongue({ y, length, thick, turn }: (typeof TONGUES)[number]): BufferGeometry {
  const profile = curve([[0, 0], [0.75, 0.13], [1, 0.38], [0.56, 0.76], [0, 1]], 2).map(([out, up]) => [out * thick, up * length] as [number, number]);
  // It hugs the tree at both ends, bulges in between, and its tip turns away.
  return reshape(turned(profile, 13), (at) => {
    const up = at.y / length;
    at.x = at.x * 0.85 + 0.09 + 0.33 * Math.max(0, up - 0.25) ** 1.5;
  }).rotateY(-turn).translate(0, y, 0);
}

const build: BuildModel = () => ({
  class: 'scenery',
  parts: [
    {
      name: 'tree',
      material: 'solid',
      geometry: join(
        trunk(0.5, 0.055, 6),
        ...[core(2, 12), ...TONGUES.map(tongue)].map((piece) => ink(reshape(piece, lean, Math.PI), 'lime', { tone })),
      ),
    },
  ],
  far: join(
    trunk(0.4, 0.07, 3),
    ink(reshape(turned([[0, 0.24], [0.26, 0.4], [0.34, 0.78], [0.21, 1.26], [0, TOP]], 7), lean, Math.PI), 'lime', { tone }),
  ),
});

export default build;
