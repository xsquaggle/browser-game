import type { Icon } from '../icon.ts';
import { bar, box, disc, shape } from './shapes.ts';

/** The band around the turning rod. */
const band = (y: number) => shape([28, y], [36, y + 7], [36, y + 12], [28, y + 5]);

// Two brass balls on arms that swing out with speed.
const icon: Icon = [
  ['plum', box(28, 8, 8, 44)],
  ['brass', band(20) + band(34)],
  ['vermilion', bar(32, 9, 9, 31, 4.6) + bar(32, 9, 55, 31, 4.6)],
  ['brass', disc(9, 32, 8.4) + disc(55, 32, 8.4) + disc(32, 7, 6)],
  ['brass-dark', 'M9 40.4A8.4 8.4 0 0 0 15 26.1A11 11 0 0 1 9 40.4Z' + 'M55 40.4A8.4 8.4 0 0 0 61 26.1A11 11 0 0 1 55 40.4Z'],
  ['bottle', box(14, 50, 36, 6) + shape([21, 56], [43, 56], [48, 63], [16, 63])],
];

export default icon;
