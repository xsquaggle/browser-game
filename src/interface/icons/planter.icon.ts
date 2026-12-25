import type { Icon } from '../icon.ts';
import { around, box, conifer, disc, shape } from './shapes.ts';

// A star with five arms on its shaft. The three upper ones hold up a tree each.
const tips = around(5, 32, 36, 17);
const notches = around(5, 32, 36, 8.5, 0.5);
const [top, right, , , left] = tips as [number, number][];

const icon: Icon = [
  ['bottle', shape([2, 62], [8, 38], [16, 38], [22, 62], [15, 62], [12, 48], [9, 62]) + shape([42, 62], [48, 38], [56, 38], [62, 62], [55, 62], [52, 48], [49, 62])],
  ['vermilion', box(5, 33, 54, 6)],
  ['pine', conifer(top![0], top![1] + 3, 20) + conifer(right![0] + 2, right![1] + 2, 20) + conifer(left![0] - 2, left![1] + 2, 20)],
  ['brass', shape(...around(5, 32, 36, 20).flatMap((tip, i) => [tip, notches[i]!]))],
  ['vermilion', disc(32, 36, 5)],
];

export default icon;
