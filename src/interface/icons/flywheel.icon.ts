import type { Icon } from '../icon.ts';
import { around, disc, ring, shape, spokes } from './shapes.ts';

// Nearly all of it is rim, because the weight is what keeps it going.
const icon: Icon = [
  ['vermilion', ring(32, 29, 28, 16) + spokes(3, 32, 29, 20, 5.5)],
  ['brass', around(3, 32, 29, 22).map(([x, y]) => disc(x, y, 4.6)).join('')],
  ['bottle', shape([14, 63], [24, 24], [40, 24], [50, 63])],
  ['brass', disc(32, 30, 5.5)],
];

export default icon;
