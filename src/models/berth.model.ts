/** For the model room: a piece of the berth in the night carriage, for one of the sleepers to sit on, and to hang from. */
import { block, curve, ink, join, plate } from './kit.ts';
import { BERTH } from './parts/night-measures.ts';
import type { BuildModel } from './types.ts';

/** Along the carriage, and across. */
const LONG = 1.5;
const DEEP = 0.86;
const MATTRESS = 0.17;
const BOARD = 0.09;

/** A board with round corners, lying flat, with its top at `top`. */
function rounded(long: number, deep: number, thick: number, top: number, bevel: number) {
  const [x, z, r] = [deep / 2, long / 2, 0.1];
  const corner = (a: number, b: number, from: number) =>
    [0, 1, 2, 3, 4].map((i) => (from + i / 4) * (Math.PI / 2)).map((angle) => [a + r * Math.cos(angle), b + r * Math.sin(angle)] as [number, number]);
  const outline = [...corner(x - r, z - r, 0), ...corner(r - x, z - r, 1), ...corner(r - x, r - z, 2), ...corner(x - r, r - z, 3)];
  return plate(outline, thick, { bevel }).rotateX(Math.PI / 2).translate(0, top - thick / 2, 0);
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'berth',
    material: 'solid',
    geometry: join(
      // The colour of the carriage. In white, a white nightshirt would grow out of it.
      ink(rounded(LONG, DEEP, MATTRESS, 0, 0.045), 'midnight'),
      ink(rounded(LONG + 0.06, DEEP + 0.06, BOARD, -MATTRESS, 0.02), 'timber'),
      ...[-1, 1].map((side) => {
        const [low, high] = [-BERTH, -MATTRESS - BOARD];
        const half = DEEP / 2 - 0.05;
        const leg = [[-half, low], [-half + 0.14, low], ...curve([[-half + 0.16, low + 0.06], [0, low + 0.3], [half - 0.16, low + 0.06]], 4), [half - 0.14, low], [half, low], [half, high], [-half, high]] as [number, number][];
        return ink(plate(leg, 0.07, { bevel: 0.015 }).translate(0, 0, side * (LONG / 2 - 0.12)), 'timber', { tone: -0.1 });
      }),
      ink(block(0.05, 0.1, LONG - 0.26).translate(0, -MATTRESS - BOARD - 0.12, 0), 'timber', { tone: -0.2 }),
    ),
  }],
});

export default build;
