import type { Icon } from '../icon.ts';
import { bar, disc } from './shapes.ts';

// A mitten for a carpet beater with three loops, strapped on at the wrist: it knocks things over and leaves the land alone.
const icon: Icon = [
  ['vermilion', bar(24, 41, 8, 60, 7)],
  ['lilac', disc(26, 21, 14) + disc(44, 18, 14.5) + disc(42, 35, 14) + bar(33, 14, 47, 28, 21) + bar(36, 27, 17.7, 48.8, 16)],
  ['lilac-light', bar(25.5, 20.5, 40, 15, 14) + disc(25.5, 20.5, 7) + disc(40, 15, 7)],
  ['vermilion', bar(17, 34.6, 32, 47.4, 5.5)],
  ['brass', disc(32.6, 48, 4.6)],
];

export default icon;
