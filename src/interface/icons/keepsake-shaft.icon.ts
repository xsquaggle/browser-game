import type { Icon } from '../icon.ts';
import { bar, box, disc, shape } from './shapes.ts';

/** The band slants around the rod, as on the real ones. */
const band = (x: number) => shape([x, 21], [x + 7, 21], [x + 14, 32], [x + 7, 32]);

/** A length of shaft with its pulley, on blocks for the journey, and still with the label of its old shed. */
const icon: Icon = [
  ['timber', box(2, 56, 60, 5) + box(9, 44, 16, 13)],
  ['plum', box(1, 21, 61, 11)],
  ['brass', band(29) + band(46)],
  ['vermilion-dark', box(9, 9, 16, 35)],
  ['vermilion', box(6, 4, 6, 45) + box(22, 4, 6, 45)],
  ['navy', bar(44, 31, 46, 39, 1.8)],
  ['wheat', shape([40, 42], [45, 36], [51, 37], [54, 43], [52, 58], [38, 56])],
  ['navy', disc(47, 41, 1.8)],
];

export default icon;
