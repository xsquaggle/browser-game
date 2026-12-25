import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

// The snow plough of a locomotive, seen from the side: its beak shoves off whatever stands on the land.
const icon: Icon = [
  ['bottle', box(50, 2, 13, 44) + box(38, 2, 24, 9)],
  ['vermilion', bar(32, 38, 56, 38, 9)],
  ['brass-dark', 'M34 13H46C47 40 38 56 22 62H8C27 52 35 36 34 13Z'],
  ['brass', 'M24 13H37C38 38 29 55 12 62H1V58C18 51 26 36 24 13Z'],
  ['paper-dark', 'M23 11H47V18H23.6Z'],
  ['vermilion', disc(56.5, 38, 6.5)],
  ['brass', disc(56.5, 38, 2.6)],
];

export default icon;
