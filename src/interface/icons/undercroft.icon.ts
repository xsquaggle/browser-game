import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

const icon: Icon = [
  ['timber', box(2, 14, 20, 7) + box(42, 14, 20, 7)],
  ['navy', shape([22, 14], [42, 14], [42, 62], [22, 62])],
  ['brass', box(22, 26, 5, 5) + box(27, 34, 5, 5) + box(32, 42, 5, 5) + box(37, 50, 5, 5) + box(22, 31, 5, 31) + box(27, 39, 5, 23) + box(32, 47, 5, 15) + box(37, 55, 5, 7)],
  ['vermilion', 'M29 2H35V8H40L32 16L24 8H29Z'],
];

export default icon;
