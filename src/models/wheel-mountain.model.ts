/**
 * The two wheels of the mountain strip. As large as the Great Wheel and much plainer: broad planks, and
 * one that somebody has replaced.
 */
import type { BufferGeometry } from 'three';
import { around, ink, join, plate, turned } from './kit.ts';
import { MOUNTAIN_WIDTH, WHEEL_RADIUS } from './measures.ts';
import type { BuildModel } from './types.ts';

const RADIUS = WHEEL_RADIUS.great - 0.3;
const HALF = MOUNTAIN_WIDTH / 2 + 0.2;
const PLANKS = 8;

function half(): BufferGeometry[] {
  const inner = RADIUS - 0.75;
  const plank = () => plate([[-0.55, 0.9], [0.55, 0.9], [0.4, inner + 0.05], [-0.4, inner + 0.05]], 0.16, { bevel: 0.03 }).translate(0, 0, 0.12);
  return [
    ink(turned([[inner, 0], [RADIUS, 0], [RADIUS, 0.22], [inner, 0.22], [inner, 0]], 96).rotateX(Math.PI / 2), 'timber', { tone: -0.2 }),
    ...around(PLANKS, plank, 'z').map((g, i) => ink(g, i === 1 ? 'vermilion' : 'timber', { tone: i === 1 ? -0.1 : -0.15 })),
    ink(turned([[1.2, 0], [1.2, 0.3], [0.7, 0.36], [0.6, 0.5], [0, 0.5]], 28).rotateX(Math.PI / 2), 'timber', { tone: -0.2 }),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'wheel',
      material: 'solid',
      castsShadow: false,
      geometry: join(
        join(...half()).translate(0, 0, HALF),
        join(...half()).rotateY(Math.PI).translate(0, 0, -HALF),
        ink(turned([[0.42, -HALF - 0.8], [0.42, HALF + 0.8]], 18).rotateX(Math.PI / 2), 'timber', { tone: -0.4 }),
      ),
    },
  ],
});

export default build;
