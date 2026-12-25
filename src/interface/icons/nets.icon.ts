import type { Icon } from '../icon.ts';
import { bar, box, conifer, disc } from './shapes.ts';

// Cords that cross, inside the sag of the net.
const cords = [bar(12, 28, 34, 54, 2.6), bar(22, 30, 42, 52, 2.6), bar(34, 30, 49, 46, 2.6)];
const crossed = [bar(52, 28, 30, 54, 2.6), bar(42, 30, 22, 52, 2.6), bar(30, 30, 15, 46, 2.6)];

const icon: Icon = [
  ['pine', conifer(27, 40, 28) + conifer(41, 40, 22)],
  ['navy', cords.join('') + crossed.join('') + 'M4 12C6 74 58 74 60 12L55.5 12C53 68 11 68 8.5 12Z' + box(8, 27, 48, 3)],
  ['bottle', disc(6, 11, 6) + disc(58, 11, 6)],
];

export default icon;
