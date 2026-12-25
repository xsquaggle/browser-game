import type { Icon } from '../icon.ts';
import { bar, box, disc, ring } from './shapes.ts';

// A long arm that reaches ahead and rolls over the land. The disc on its other end drops when it has found something.
const icon: Icon = [
  ['bottle', box(33, 58, 22, 5) + box(40, 28, 8, 32)],
  ['vermilion', bar(12, 47, 44, 27, 6) + bar(44, 27, 53, 21, 6)],
  ['brass', ring(12, 50, 10, 4)],
  ['navy', disc(53, 16, 10.5)],
  ['paper', disc(53, 16, 6)],
  ['vermilion', disc(53, 16, 2.6)],
  ['brass', disc(44, 28, 5)],
];

export default icon;
