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

/** The jaws meet here. */
const BITE = { x: 45, y: 158 };

const sleeve: Icon = [
  ['navy', shape([20, 0], [66, 0], [64, 62], [24, 62])],
  ['bottle-dark', shape([20, 0], [31, 0], [33, 62], [24, 62])],
  ['brass', box(23, 44, 42, 4.5) + box(23.4, 53, 41.4, 4.5)],
  ['lilac-light', shape([27, 62], [61, 62], [63, 71], [25, 71])],
];

/** The fist, and its fingers around the handles. */
const glove: Icon = [
  ['lilac', disc(45, 86, 19)],
  ['lilac-light', disc(48, 84, 17)],
  ['lilac-light', bar(30, 78, 57, 77, 9.5) + bar(29, 88, 58, 88, 9.5) + bar(31, 98, 56, 98, 9)],
  ['lilac', bar(31, 83, 56, 82.6, 1.7) + bar(31, 93, 56, 93, 1.7)],
];

/** The punch, with its handles this far apart. */
function punch(apart: number): Icon {
  const pivot = { x: 45, y: 122 };
  const handle = (side: number) => bar(pivot.x - side * 2, pivot.y, 45 + side * (9 + apart), 90, 7);
  const jaw = (side: number) => shape(
    [pivot.x - side * 6, pivot.y - 5], [pivot.x + side * (8 + apart * 0.7), pivot.y + 6], [BITE.x + side * (9 + apart), BITE.y - 12],
    [BITE.x + side * (7 + apart), BITE.y + 4], [BITE.x + side * (apart * 0.8), BITE.y + 4], [BITE.x + side * (1.5 + apart * 0.8), BITE.y - 14], [pivot.x, pivot.y + 8],
  );
  return [
    ['brass-dark', handle(1) + jaw(-1)],
    ['brass', handle(-1) + jaw(1)],
    ['navy', disc(pivot.x, pivot.y, 4.4)],
    ['brass', disc(pivot.x, pivot.y, 2)],
  ];
}

export const ARM: { box: string; open: Icon; closed: Icon } = {
  box: '0 0 90 166',
  open: [...punch(7), ...sleeve, ...glove],
  closed: [...punch(0), ...sleeve, ...glove],
};
