import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

const icon: Icon = [
  ['vermilion', shape([4, 26], [12, 12], [52, 12], [60, 26])],
  ['lilac-light', box(10, 26, 44, 24)],
  ['navy', box(16, 34, 9, 16) + box(38, 32, 11, 9)],
  ['bottle', box(4, 24, 56, 5) + box(2, 50, 60, 8)],
  ['brass', disc(32, 18, 5)],
];

export default icon;
