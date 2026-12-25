import type { Icon } from '../icon.ts';
import { bar, shape } from './shapes.ts';

// A slab of land with a hole in it: something fell off, and took the paper with it. Underneath are the boards.
const icon: Icon = [
  ['meadow', shape([0, 48], [49, 48], [64, 9], [64, 19], [50, 59], [0, 59])],
  ['lime', shape([15, 9], [64, 9], [49, 49], [0, 49])],
  ['plum', shape([17, 24], [27, 15], [47, 16], [51, 25], [44, 39], [22, 42], [13, 34])],
  // The gaps between the boards.
  ['navy', bar(31, 16, 22, 41, 2.4) + bar(43, 16, 33, 40, 2.4)],
  ['paper-dark', shape([27, 15], [47, 16], [44, 4], [33, 3]) + shape([48, 17], [51, 25], [57, 25], [59, 18]) + shape([42, 40], [23, 42], [27, 47], [37, 47]) + shape([17, 24], [13, 34], [7, 33], [10, 25])],
];

export default icon;
