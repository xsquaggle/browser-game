import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

const icon: Icon = [
  ['vermilion', box(4, 18, 56, 28)],
  ['paper', box(9, 23, 10, 11) + box(22, 23, 10, 11) + box(35, 23, 10, 11) + box(48, 23, 8, 11)],
  ['brass', 'M2 18Q4 11 12 11H52Q60 11 62 18Z' + box(4, 38, 56, 3)],
  ['navy', box(8, 46, 48, 4) + disc(16, 52, 5) + disc(27, 52, 5) + disc(39, 52, 5) + disc(50, 52, 5)],
];

export default icon;
