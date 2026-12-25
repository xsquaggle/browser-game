import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

const icon: Icon = [
  ['bottle', box(5, 12, 9, 50) + box(50, 12, 9, 50) + box(5, 12, 54, 8) + box(2, 56, 60, 6)],
  ['vermilion', box(14, 2, 36, 5) + box(28, 4, 8, 28)],
  ['brass', box(17, 30, 30, 8)],
  ['brass-dark', shape([20, 38], [25, 44], [30, 38]) + shape([34, 38], [39, 44], [44, 38])],
  ['vermilion', shape([18, 49], [25, 43.5], [32, 49]) + shape([32, 49], [39, 43.5], [46, 49])],
  ['navy', box(20, 49, 10, 7) + box(34, 49, 10, 7)],
];

export default icon;
