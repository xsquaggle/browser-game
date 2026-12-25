import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

const icon: Icon = [
  ['bottle', box(42, 6, 7, 52) + box(30, 56, 31, 6)],
  ['vermilion', box(4, 12, 42, 14)],
  ['paper', box(11, 12, 6, 14)],
  ['brass', disc(45, 19, 7) + shape([40, 6], [45.5, 0], [51, 6])],
];

export default icon;
