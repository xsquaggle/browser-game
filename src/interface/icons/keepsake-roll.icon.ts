import type { Icon } from '../icon.ts';
import { box, disc, ring } from './shapes.ts';

/** The roll of blank ground, with a good length of it still to come. */
const icon: Icon = [
  ['paper-dark', disc(24, 26, 23) + box(24, 42, 38, 7)],
  ['lilac', ring(24, 26, 23, 18.5) + ring(24, 26, 13.5, 9)],
  ['vermilion', disc(24, 26, 4.5)],
  ['bottle', box(6, 55, 3, 7) + box(59, 55, 3, 7) + box(6, 57, 56, 3) + box(20, 55, 3, 7) + box(33, 55, 3, 7) + box(46, 55, 3, 7)],
];

export default icon;
