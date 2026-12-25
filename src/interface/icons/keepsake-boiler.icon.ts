import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

/** A boiler on its side, roped up for the journey. */
const icon: Icon = [
  ['bottle', 'M12 16H50Q60 16 60 32T50 48H12Q3 48 3 32T12 16Z'],
  ['brass', box(28, 7, 9, 10)],
  ['paper-dark', box(15, 14, 4.5, 36) + box(44, 14, 4.5, 36)],
  ['paper', disc(32, 32, 9)],
  ['vermilion', bar(32, 32, 38, 26, 3)],
  ['timber', box(2, 50, 60, 5) + box(8, 55, 7, 7) + box(49, 55, 7, 7)],
];

export default icon;
