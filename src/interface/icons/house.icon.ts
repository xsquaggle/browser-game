import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

const icon: Icon = [
  ['vermilion-dark', box(42, 10, 7, 16)],
  ['vermilion', shape([4, 34], [18, 14], [46, 14], [60, 34])],
  ['lilac-light', box(10, 34, 44, 24)],
  ['navy', box(18, 42, 9, 16) + box(36, 41, 10, 8)],
];

export default icon;
