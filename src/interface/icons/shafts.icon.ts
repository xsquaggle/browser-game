import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

// One shaft under the roof. The small wheel on its right gets round twice as often as the large one on its left.
const icon: Icon = [
  ['bottle', box(8, 2, 6, 16) + box(50, 2, 6, 16)],
  ['brass', box(1, 13, 62, 7)],
  ['paper-dark', shape([5, 17], [9, 17], [13, 50], [9, 50]) + shape([27, 17], [31, 17], [27, 50], [23, 50]) + shape([41, 17], [44, 17], [44, 52], [41, 52]) + shape([51, 17], [54, 17], [54, 52], [51, 52])],
  ['vermilion', disc(18, 49, 13) + disc(47.5, 53, 8)],
  ['navy', disc(18, 49, 4) + disc(47.5, 53, 3)],
];

export default icon;
