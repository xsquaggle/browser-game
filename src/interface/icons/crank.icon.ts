import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

const icon: Icon = [
  ['brass-dark', disc(26, 26, 22)],
  ['brass', disc(26, 26, 17)],
  ['bottle', bar(26, 26, 42, 52, 8) + disc(26, 26, 6)],
  ['vermilion', box(38, 46, 24, 11)],
];

export default icon;
