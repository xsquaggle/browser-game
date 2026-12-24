/**
 * Carries the Great Wheel: a pair of tapered legs in front and one behind, from the axle down to the
 * cellar floor. It is slim, because half of the works can only be seen past it.
 */
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { WHEEL_RADIUS } from './measures.ts';
import { bolts } from './parts/machine-parts.ts';
import { SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

/** From the axle down to the floor. */
const HEIGHT = -SHED.cellar - WHEEL_RADIUS.great;
const SPREAD = 4.6;
const FRONT = 4.28;

/** Two legs in one piece, with a round shoulder over the axle. Drawn from the axle down. */
function legs(): BufferGeometry {
  const down = -HEIGHT + 0.5;
  const right = [[SPREAD + 0.5, down], ...curve([[1.05, -2.1], [0.98, -0.4], [0.62, 0.62], [0, 0.94]], 6)] as [number, number][];
  const left = right.map(([x, y]) => [-x, y] as [number, number]).reverse().slice(1);
  const inside = [[-SPREAD + 0.42, down], ...curve([[-0.62, -3.1], [-0.4, -2.35], [0, -2.1], [0.4, -2.35], [0.62, -3.1]], 4), [SPREAD - 0.42, down]] as [number, number][];
  return ink(plate([...right, ...left, ...inside], 0.44, { bevel: 0.09 }), 'bottle', { tone: ({ y }) => 0.12 + (y / HEIGHT) * 0.55 });
}

function trestle(side: 1 | -1): BufferGeometry[] {
  const z = side * FRONT;
  const tie = (y: number) => {
    const half = SPREAD * (-y / HEIGHT) + 0.5;
    return ink(block(half * 2, 0.4, 0.3, { bevel: 0.06 }).translate(0, y, z), 'bottle', { tone: -0.05 });
  };
  return [
    legs().translate(0, 0, z),
    tie(-10.6),
    ink(block(SPREAD * 2 + 2.4, 0.5, 1.2, { bevel: 0.1, taper: [0.95, 0.75] }).translate(0, -HEIGHT, z), 'bottle', { tone: 0.05 }),
    ink(turned([[0.62, 0], [0.62, 0.16], [0.53, 0.24], [0.36, 0.24], [0.32, 0.18], [0.24, 0.18], [0.2, 0.34], [0, 0.36]], 28).rotateX((side * Math.PI) / 2), 'brass', { tone: 0.14 }).translate(0, 0, z + side * 0.2),
    ...[-1, 1].map((x) => bolts(4, 0.3, 0.09, 0).rotateY(side > 0 ? 0 : Math.PI).translate(x * (SPREAD - 0.1), -HEIGHT + 1.05, z + side * 0.21)),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'stand', material: 'solid', castsShadow: false, geometry: join(...trestle(1), ...trestle(-1)) }],
});

export default build;
