import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

// A signal post: the roller at its foot feels the land, the drum says what it looks for, and the arm gives the answer.
const icon: Icon = [
  ['brass', box(20, 49, 42, 9)],
  ['vermilion', box(35, 49, 4, 9) + box(56, 49, 4, 9)],
  ['bottle', box(15, 5, 7, 58)],
  ['vermilion', shape([18, 6], [58, 6], [53, 12], [58, 18], [18, 18]) + box(11, 46, 15, 15)],
  ['paper', box(41, 6, 7, 12)],
  ['brass', shape([18.5, 0], [23, 5], [14, 5]) + disc(18.5, 12, 4)],
  ['navy', box(6, 25, 26, 14)],
  ['paper', 'M9 39C14 38 14 28 19 28S24 38 29 39Z'],
  ['vermilion', box(3, 22, 32, 4) + box(3, 38, 32, 4)],
];

export default icon;
