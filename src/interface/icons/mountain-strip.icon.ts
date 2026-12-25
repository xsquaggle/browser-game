import type { Icon } from '../icon.ts';
import { shape, box } from './shapes.ts';

const icon: Icon = [
  ['lilac', shape([2, 50], [20, 14], [30, 32], [42, 8], [62, 50])],
  ['paper-dark', shape([20, 14], [14, 26], [20, 23], [25, 27], [26, 25]) + shape([42, 8], [35, 21], [42, 18], [50, 25])],
  ['timber', box(2, 50, 60, 6)],
];

export default icon;
