import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

/** Where the windows are. */
const windows = [9, 21, 33, 45];

// The sleeping car: wheels up, roof down, every lamp lit, and a bell pull that gives it away.
const icon: Icon = [
  ['bottle', box(1, 3, 62, 4)],
  ['brass', [13, 23, 41, 51].map((x) => disc(x, 11, 4.4)).join('')],
  ['navy', box(7, 13, 50, 5) + box(4, 17, 56, 29)],
  ['brass', box(4, 19, 56, 3)],
  ['wheat', windows.map((x) => box(x, 26, 9.6, 12)).join('')],
  ['vermilion', windows.map((x) => box(x, 35, 9.6, 3)).join('')],
  ['lilac', 'M2 45H62Q60 53 50 53H14Q4 53 2 45Z'],
  ['navy', box(31.2, 52, 1.6, 5)],
  ['brass', disc(32, 59, 3)],
];

export default icon;
