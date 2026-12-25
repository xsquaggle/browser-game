import type { Icon } from '../icon.ts';
import { around, bar, box, disc, ring, spokes } from './shapes.ts';

// A heavy rim, and three weights that keep it going.
const icon: Icon = [
  ['bottle', bar(32, 29, 14, 60, 7) + bar(32, 29, 50, 60, 7) + box(6, 58, 52, 5)],
  ['vermilion', ring(32, 28, 26, 19) + spokes(3, 32, 28, 22, 5)],
  ['brass', around(3, 32, 28, 21).map(([x, y]) => disc(x, y, 7)).join('') + disc(32, 28, 5)],
];

export default icon;
