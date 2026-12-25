import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

const house = (x: number) => shape([x - 6, 50], [x - 6, 44], [x, 38.5], [x + 6, 44], [x + 6, 50]);

const icon: Icon = [
  ['bottle', box(4, 16, 8, 46) + box(52, 16, 8, 46) + box(4, 16, 56, 7) + box(1, 57, 14, 5) + box(49, 57, 14, 5)],
  ['vermilion', box(8, 5, 48, 5) + disc(8, 7.5, 6) + disc(56, 7.5, 6) + box(27, 4, 10, 28) + box(14, 29, 36, 6)],
  ['brass', box(14, 35, 36, 18)],
  ['navy', house(23) + house(41)],
];

export default icon;
