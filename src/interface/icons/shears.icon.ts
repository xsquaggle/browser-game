import type { Icon } from '../icon.ts';
import { bar, ring, disc } from './shapes.ts';

const icon: Icon = [
  ['brass', bar(40, 34, 6, 10, 7) + bar(40, 30, 6, 54, 7)],
  ['vermilion', ring(50, 18, 11, 6) + ring(50, 46, 11, 6)],
  ['bottle', disc(36, 32, 4)],
];

export default icon;
