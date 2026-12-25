import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

/** Another shed, down the line, with its doors open. */
const icon: Icon = [
  ['bottle', 'M8 44V26A24 24 0 0 1 56 26V44Z'],
  ['wheat', 'M18 44V27A14 14 0 0 1 46 27V44Z'],
  ['vermilion', shape([18, 44], [18, 16], [10, 12], [10, 48]) + shape([46, 44], [46, 16], [54, 12], [54, 48])],
  ['navy', shape([30, 44], [27, 44], [14, 63], [19, 63]) + shape([34, 44], [37, 44], [50, 63], [45, 63]) + box(25, 48, 14, 2.5) + box(21.5, 53, 21, 3) + box(17.5, 58.5, 29, 3.5)],
];

export default icon;
