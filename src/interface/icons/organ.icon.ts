import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

/** Three boilers with their lids, the middle one highest: where they stand, and how high they reach. */
const pipes = [[21, 25], [32, 15], [43, 25]] as const;

// A steam organ in a pointed frame.
const icon: Icon = [
  ['bottle', shape([32, 0], [54, 28], [54, 50], [10, 50], [10, 28])],
  ['navy', shape([32, 7], [49, 30], [49, 48], [15, 48], [15, 30])],
  ['lilac', pipes.map(([x, y]) => box(x - 4.4, y, 8.8, 46 - y)).join('')],
  ['navy', pipes.map(([x, y]) => shape([x, y + 6], [x + 2.6, y + 13], [x - 2.6, y + 13])).join('')],
  ['brass', pipes.map(([x, y]) => box(x - 5.4, y - 2, 10.8, 3.4) + disc(x, y - 3, 2.2)).join('') + disc(10, 26, 3) + disc(54, 26, 3)],
  ['bottle', box(5, 45, 54, 18)],
  ['paper-dark', disc(44, 54, 6)],
  ['vermilion', shape([43, 55], [47, 49.5], [45.4, 55.8])],
  ['brass', box(12, 50, 5, 9) + box(20, 50, 5, 9) + box(28, 50, 5, 9)],
];

export default icon;
