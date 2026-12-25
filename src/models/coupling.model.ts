/** What holds two vehicles together: a hook on each, and three fat links that sag between them. Its origin lies halfway between the hooks, at the height of the buffers. */
import { TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, join, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

/** From the middle to where each hook leaves its vehicle. */
const REACH = 0.42;

function link(x: number, y: number, tilt: number, upright: boolean): BufferGeometry {
  const ring = crease(new TorusGeometry(0.1, 0.035, 12, 28)).scale(1.35, 1, 1.15);
  if (!upright) ring.rotateX(Math.PI / 2);
  return ink(ring.rotateZ(tilt).translate(x, y, 0), upright ? 'brass' : 'navy');
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'chain',
    material: 'solid',
    geometry: join(
      ...[-1, 1].flatMap((side) => [
        ink(block(0.2, 0.14, 0.14, { bevel: 0.03 }).translate(side * (REACH - 0.1), -0.07, 0), 'navy'),
        ink(turned([[0, 0.09], [0.12, 0.08], [0.17, 0.05], [0.17, 0], [0, 0]].reverse() as [number, number][], 28).rotateZ((side * Math.PI) / 2).translate(side * REACH, 0, 0), 'bottle'),
      ]),
      link(-0.2, -0.05, -0.5, true),
      link(0, -0.1, 0, false),
      link(0.2, -0.05, 0.5, true),
    ),
  }],
});

export default build;
