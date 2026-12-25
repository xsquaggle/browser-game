import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

/** Its chimney is a top hat and its dome a bowler, and it goes to the left. */
const icon: Icon = [
  ['bottle', box(4, 42, 56, 4)],
  ['vermilion', box(12, 25, 36, 17) + box(44, 16, 16, 28)],
  ['navy', 'M4 29Q4 24 9 24H17V43H4Z' + 'M6.5 3H20.5L19 20H8Z' + box(3, 18.5, 21, 3.5) + box(48, 20, 8, 8)],
  ['paper-dark', 'M7.7 13H19.3L18.9 17H8.1Z' + 'M41 17Q42 11 48 11H63V17Z'],
  ['brass', 'M28 23.5a6 6 0 0 1 12 0Z' + box(25, 22.5, 18, 3) + disc(28, 49, 11.5) + disc(50, 49, 11.5) + disc(8, 55, 5.5)],
  ['vermilion-dark', disc(28, 49, 8.5) + disc(50, 49, 8.5) + disc(8, 55, 3)],
  ['paper-dark', bar(28, 49, 50, 49, 3)],
  ['navy', disc(28, 49, 2.5) + disc(50, 49, 2.5)],
];

export default icon;
