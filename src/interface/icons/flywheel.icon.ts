import type { Icon } from '../icon.ts';
import { around, bar, box, disc, ring, shape, spokes } from './shapes.ts';

/** A weight on a spoke, square to it. */
const weights = (r: number) => around(3, 32, 36, r, 0.5).map(([x, y]) => {
  const [dx, dy] = [(y - 36) / r, (32 - x) / r];
  return bar(x - dx * 8, y - dy * 8, x + dx * 8, y + dy * 8, 7);
}).join('');

// It hangs from a bracket under the machine. Nearly all of it is rim, because the weight is what keeps it going.
const icon: Icon = [
  ['bottle', box(1, 0, 62, 9) + shape([20, 6], [44, 6], [36, 38], [28, 38])],
  ['vermilion', ring(32, 36, 27, 19.5) + spokes(3, 32, 36, 21, 5, 0.5)],
  ['brass', weights(14.5) + disc(8, 4.5, 2.8) + disc(56, 4.5, 2.8)],
  ['vermilion', disc(32, 36, 6)],
];

export default icon;
