import type { Icon } from '../icon.ts';
import { bar, box, sheep } from './shapes.ts';

const flock = sheep(46, 57, 25);

const icon: Icon = [
  ['bottle', box(3, 40, 24, 5) + box(5, 44, 5, 18) + box(20, 44, 5, 18)],
  ['vermilion', 'M11 41V20C11 -1 53 -3 53 19C53 26 47 29 42 26L45 20C47 21 47 19 46 16C43 6 19 7 19 21V41Z'],
  ['navy', bar(47, 27, 36, 40, 1.8) + bar(47, 27, 58, 40, 1.8) + flock.dark],
  ['lilac', flock.wool],
];

export default icon;
