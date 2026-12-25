import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

/** The crook of an old Shepherd, patched, with the label of another railway. */
const icon: Icon = [
  ['bottle', box(8, 48, 34, 6) + box(10, 52, 6, 11) + box(34, 52, 6, 11)],
  ['vermilion', 'M19 49V22C19 -2 58 -4 58 21C58 29 51 32 45 29L48 22C51 23 51 21 50 18C47 7 28 8 28 23V49Z'],
  ['brass', box(17, 33, 13, 6)],
  ['navy', bar(30, 36, 41, 42, 1.8)],
  ['wheat', 'M39 40L45 35L60 43L54 55L39 47Z'],
  ['navy', disc(44, 41, 1.8)],
];

export default icon;
