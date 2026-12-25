import type { Icon } from '../icon.ts';
import { box, disc, ring } from './shapes.ts';

const icon: Icon = [
  ['vermilion', box(8, 26, 34, 18) + box(40, 14, 18, 30) + box(36, 10, 26, 5)],
  ['navy', box(12, 12, 8, 15) + 'M9 8H23L20 14H12Z' + box(45, 19, 9, 10)],
  ['brass', disc(31, 25, 5) + box(4, 43, 56, 4)],
  ['vermilion-dark', 'M2 54L8 44V54Z'],
  ['navy', ring(16, 52, 8, 3) + ring(33, 52, 8, 3) + ring(50, 52, 8, 3)],
];

export default icon;
