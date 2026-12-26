/** The conductor's arm with a ticket punch in its glove, as at the till, and the clover that it cuts. */
import type { Icon } from '../icon.ts';
import { bar, box, disc, round, shape } from '../icons/shapes.ts';

/** A clover leaf with its stalk around (x, y), as one outline, so that it can be cut out of something. */
export function clover(x: number, y: number, size: number): string {
  const [out, r, stalk] = [size * 0.52, size * 0.5, size * 0.13];
  const lobe = { x: out * Math.cos(Math.PI / 6), y: out * 0.5 };
  // Where two lobes meet, on the way out between them.
  const meet = out / 2 + Math.sqrt(r * r - (out * out * 3) / 4);
  const shoulder = { x: meet * Math.cos(Math.PI / 6), y: -meet * 0.5 };
  const hip = lobe.y + Math.sqrt(r * r - (lobe.x - stalk) ** 2);
  const at = (px: number, py: number) => `${round(x + px)} ${round(y + py - size * 0.06)}`;
  const arc = (px: number, py: number) => `A${round(r)} ${round(r)} 0 1 1 ${at(px, py)}`;
  return `M${at(shoulder.x, shoulder.y)}${arc(stalk, hip)}L${at(stalk * 2.4, size * 1.08)}L${at(-stalk * 2.4, size * 1.08)}L${at(-stalk, hip)}${arc(-shoulder.x, shoulder.y)}${arc(shoulder.x, shoulder.y)}Z`;
}

/** The rivet of the punch. Below it, the closed jaws go around the place that they cut. */
const RIVET = { x: 45, y: 118 };
const JAW = { wide: 20, high: 26, thick: 7.5 };

/** One half of the punch, turned by so many radians: a handle, and on the other side of the rivet its jaw. */
function half(side: 1 | -1, open: number): { jaw: string; handle: string } {
  const [cos, sin] = [Math.cos(open * side), Math.sin(open * side)];
  const turn = (x: number, y: number): [number, number] => [RIVET.x + cos * x + sin * y, RIVET.y - sin * x + cos * y];
  const along = (wide: number, high: number) => Array.from({ length: 15 }, (_, i) => {
    const angle = (i / 14) * Math.PI;
    return turn(side * wide * Math.sin(angle), JAW.high * 1.02 - high * Math.cos(angle));
  });
  const [x, y] = turn(-side * 13, -48);
  return {
    jaw: shape(...along(JAW.wide, JAW.high), ...along(JAW.wide - JAW.thick, JAW.high - JAW.thick * 0.8).reverse()),
    handle: bar(...turn(0, 4), x, y, 7.5),
  };
}

/** A bar with round ends. */
const finger = (x1: number, y1: number, x2: number, y2: number, width: number) =>
  bar(x1, y1, x2, y2, width) + disc(x1, y1, width / 2) + disc(x2, y2, width / 2);

/** The arm and the punch. The fist closes with it. */
function arm(open: number): Icon {
  const [left, right] = [half(1, open), half(-1, open)];
  const grip = 9 + open * 52;
  return [
    ['brass-dark', right.handle + right.jaw],
    // The heel of the hand lies behind the handles, and the fingers over them.
    ['lilac', shape([27, 58], [63, 58], [48 + grip, 74], [46 + grip * 0.8, 99], [44 - grip * 0.8, 95], [42 - grip, 74])],
    ['brass', left.handle + left.jaw],
    ['navy', disc(RIVET.x, RIVET.y, 5)],
    ['paper', disc(RIVET.x, RIVET.y, 2.2)],
    ['lilac-light', [0, 1, 2, 3].map((i) => finger(41 - i, 71 + i * 9.4, 46 + grip - i * 1.6, 70 + i * 9.4, 8.2)).join('')],
    ['lilac-light', finger(31 - open * 26, 65, 39 - grip * 0.5, 90, 11.5)],
    ['navy', shape([18, 0], [68, 0], [66, 50], [24, 50])],
    ['bottle-dark', shape([18, 0], [30, 0], [34, 50], [24, 50])],
    ['brass', box(23.4, 33, 43.4, 4.5) + box(24, 42, 42.4, 4.5)],
    ['lilac-light', shape([27, 50], [63, 50], [65, 60], [25, 60])],
  ];
}

export const ARM: { box: string; open: Icon; closed: Icon } = { box: '0 0 90 172', open: arm(0.23), closed: arm(0) };
