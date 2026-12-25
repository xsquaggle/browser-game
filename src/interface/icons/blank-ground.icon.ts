import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

const icon: Icon = [
  ['paper-dark', shape([4, 40], [18, 26], [60, 26], [46, 40])],
  ['lilac', box(4, 40, 42, 8) + shape([46, 40], [60, 26], [60, 34], [46, 48])],
];

export default icon;
