/** The conductor's arm with a ticket punch in its glove, as at the till, and the clover that it cuts. */
import type { Icon } from '../icon.ts';
import { bar, box, disc, round, shape } from '../icons/shapes.ts';

/** A clover leaf on its thin, slanting stalk around (x, y), as one outline, so that it can be cut out of something. */
export function clover(x: number, y: number, size: number): string {
  const [out, r, stalk, end] = [size * 0.52, size * 0.5, size * 0.1, size * 1.22];
  const lobe = { x: out * Math.cos(Math.PI / 6), y: out * 0.5 };
  // Where two lobes meet, on the way out between them.
  const meet = out / 2 + Math.sqrt(r * r - (out * out * 3) / 4);
  const shoulder = { x: meet * Math.cos(Math.PI / 6), y: -meet * 0.5 };
  const hip = lobe.y + Math.sqrt(r * r - (lobe.x - stalk) ** 2);
  const lean = (end - hip) * 0.4;
  const at = (px: number, py: number) => `${round(x + px)} ${round(y + py - size * 0.06)}`;
  const arc = (px: number, py: number) => `A${round(r)} ${round(r)} 0 1 1 ${at(px, py)}`;
  return `M${at(shoulder.x, shoulder.y)}${arc(stalk, hip)}L${at(stalk + lean, end)}L${at(-stalk + lean, end)}L${at(-stalk, hip)}${arc(-shoulder.x, shoulder.y)}${arc(shoulder.x, shoulder.y)}Z`;
}

/** The rivet of the punch. Below it is the nose, which closes over the place that it cuts. */
const RIVET = { x: 45, y: 118 };
const NOSE = { wide: 17, high: 45 };

/** One half of the punch, turned by so many radians: a handle, and on the other side of the rivet its jaw. */
function half(side: 1 | -1, open: number): { jaw: string; handle: string } {
  const [cos, sin] = [Math.cos(open * side), Math.sin(open * side)];
  const turn = (x: number, y: number): [number, number] => [RIVET.x + cos * x * side + sin * y, RIVET.y - sin * x * side + cos * y];
  const { wide, high } = NOSE;
  return {
    jaw: shape(turn(0, -4), turn(7, 2), turn(9, 11), turn(wide, 17), turn(wide, high - 6), turn(wide - 5, high), turn(0, high)),
    handle: bar(...turn(0, 4), ...turn(-10, -50), 7.5),
  };
}

/** A bar with round ends. */
const finger = (x1: number, y1: number, x2: number, y2: number, width: number) =>
  bar(x1, y1, x2, y2, width) + disc(x1, y1, width / 2) + disc(x2, y2, width / 2);

/** The arm and the punch. */
function arm(open: number): Icon {
  const [left, right] = [half(1, open), half(-1, open)];
  return [
    ['brass-dark', right.handle + right.jaw],
    // The heel of the hand lies behind the handles, and the fingers over them.
    ['lilac', shape([26, 58], [64, 58], [70, 70], [67, 101], [36, 103], [21, 74])],
    ['brass', left.handle + left.jaw],
    ['navy', disc(RIVET.x, RIVET.y, 5)],
    ['paper', disc(RIVET.x, RIVET.y, 2.2)],
    ['paper', [0, 1, 2, 3].map((i) => finger(42 - i, 70 + i * 9.4, 65 - i * 1.4, 69 + i * 9.4, 7.8)).join('')],
    ['lilac', finger(28.5, 65, 35.5, 91, 14)],
    ['paper', finger(27.5, 65, 34, 89, 11)],
    ['navy', shape([18, -24], [68, -24], [66, 50], [24, 50])],
    ['bottle-dark', shape([18, -24], [30, -24], [34, 50], [24, 50])],
    ['brass', box(22.9, 33, 43.8, 4.5) + box(23.5, 42, 42.8, 4.5)],
    ['paper', shape([27, 50], [63, 50], [65, 60], [25, 60])],
    ['lilac', shape([25.2, 59], [64.8, 59], [65, 62], [25, 62])],
  ];
}

export const ARM: { box: string; open: Icon; closed: Icon } = { box: '0 -24 90 192', open: arm(0.17), closed: arm(0) };
