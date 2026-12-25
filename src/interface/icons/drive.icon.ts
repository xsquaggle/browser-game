import type { Icon } from '../icon.ts';
import { around, bar, box, disc, ring, shape, spokes } from './shapes.ts';

/** The band slants around the rod, as on the real ones. */
const band = (x: number) => shape([x, 6], [x + 6, 6], [x + 12, 15], [x + 6, 15]);
/** Short teeth around a wheel. */
const teeth = (count: number, x: number, y: number, r: number, width: number) => around(count, x, y, r + 3).map(([tx, ty]) => bar(x + (tx - x) * 0.7, y + (ty - y) * 0.7, tx, ty, width)).join('');

// The rod from the locomotive, the wheel that it turns, and the pinion that hands the turning on.
const icon: Icon = [
  ['bottle', box(47, 1, 6, 19)],
  ['plum', box(1, 6, 62, 9)],
  ['brass', band(4) + band(24)],
  ['brass', ring(23, 38, 20, 15) + teeth(14, 23, 38, 20, 5)],
  ['plum', ring(23, 38, 17.5, 13) + spokes(6, 23, 38, 17, 4.4) + disc(23, 38, 6)],
  ['vermilion', disc(51, 49, 8) + teeth(8, 51, 49, 8, 4.6)],
  ['bottle', disc(23, 38, 3) + disc(51, 49, 3)],
];

export default icon;
