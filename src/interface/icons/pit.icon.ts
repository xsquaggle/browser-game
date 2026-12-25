import type { Icon } from '../icon.ts';
import { bar, box, shape } from './shapes.ts';

// The land comes down off the last wheel and folds itself up between the walls.
const icon: Icon = [
  ['plum', shape([10, 38], [54, 38], [58, 50], [6, 50])],
  ['meadow', box(23, 1, 18, 24)],
  ['meadow', bar(40, 24, 13, 30, 5.4)],
  ['timber', bar(13, 30, 51, 35.5, 5.4)],
  ['meadow', bar(51, 35.5, 13, 41, 5.4)],
  ['timber', bar(13, 41, 51, 46, 5.4)],
  ['navy', shape([1, 43], [63, 43], [60, 63], [4, 63])],
  ['lilac', box(1, 41, 62, 4.4) + box(10, 50, 9, 3) + box(33, 56, 10, 3) + box(45, 50, 8, 3)],
];

export default icon;
