/** For the model room: three benches from a carriage, cut off after four seats, one above the other as on a grandstand. */
import { block, ink, join } from './kit.ts';
import { bench } from './parts/carriage-inside.ts';
import { CARRIAGE_SIZE } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { seat } = CARRIAGE_SIZE;
export const SEATS = 4;
/** Where people sit in each row, from the middle of the first one on the floor. They face +z, and see over the hats before them. */
export const ROWS = [0, 1, 2].map((row) => ({ y: row * 0.95, z: row * -1.25 }));

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'benches',
    material: 'solid',
    geometry: join(
      ...ROWS.map(({ y, z }) => bench(SEATS).translate(0, 0, -seat.z).rotateY(Math.PI).translate(0, y, z)),
      ...ROWS.slice(1).map(({ y, z }) => ink(block(SEATS * seat.apart + 0.5, y, 1.2, { bevel: 0.05 }).translate(0, 0, z), 'bottle')),
    ),
  }],
});

export default build;
