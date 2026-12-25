import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

const icon: Icon = [
  ['paper-dark', box(2, 40, 28, 8) + box(34, 40, 28, 8)],
  ['vermilion', bar(22, 38, 28, 50, 3.5) + bar(28, 38, 34, 50, 3.5) + bar(34, 38, 40, 50, 3.5)],
  ['bottle', box(8, 52, 48, 8) + box(26, 6, 12, 14)],
  ['brass', 'M22 18H42L34 36H30Z'],
  ['vermilion', bar(38, 12, 56, 6, 5) + disc(57, 6, 5)],
];

export default icon;
