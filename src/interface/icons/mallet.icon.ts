import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

// It hangs under the machine, and swings against its anvil.
const icon: Icon = [
  ['bottle', box(1, 2, 62, 10) + box(8, 10, 11, 40) + box(5, 42, 17, 20)],
  ['navy', box(22, 44, 5, 14)],
  ['vermilion', bar(40, 10, 47, 42, 7)],
  ['brass', bar(31, 47, 62, 40, 19) + disc(11, 7, 3) + disc(24, 7, 3)],
  ['vermilion', bar(36.4, 45.8, 39.8, 45, 19) + bar(53, 42, 56.4, 41.2, 19) + disc(40, 9, 6)],
];

export default icon;
