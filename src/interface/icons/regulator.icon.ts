import type { Icon } from '../icon.ts';
import { bar, box, disc } from './shapes.ts';

const icon: Icon = [
  ['bottle', 'M6 56A26 26 0 0 1 58 56Z' + box(2, 54, 60, 8)],
  ['paper', 'M14 52L20 50L21 53L14 55ZM19 40L24 43L22 46L17 43ZM30 33H34V39H30Z'],
  ['vermilion', bar(32, 54, 50, 16, 6)],
  ['brass', disc(51, 13, 8) + disc(32, 54, 6)],
];

export default icon;
