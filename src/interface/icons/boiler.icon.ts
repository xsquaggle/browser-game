import type { Icon } from '../icon.ts';
import { box, disc, bar } from './shapes.ts';

const icon: Icon = [
  ['bottle', 'M10 20Q10 10 32 10T54 20V52H10Z' + box(6, 52, 52, 7)],
  ['brass', box(10, 22, 44, 4) + box(10, 46, 44, 4) + box(27, 3, 10, 9)],
  ['paper', disc(32, 36, 9)],
  ['vermilion', bar(32, 36, 38, 30, 3)],
];

export default icon;
