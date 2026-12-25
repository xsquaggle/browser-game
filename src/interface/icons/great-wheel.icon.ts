import type { Icon } from '../icon.ts';
import { disc, ring, spokes } from './shapes.ts';

const icon: Icon = [
  ['vermilion', ring(32, 32, 24, 19) + spokes(8, 32, 32, 21, 4)],
  ['meadow', 'M32 2A30 30 0 0 1 32 62V56A24 24 0 0 0 32 8Z'],
  ['bottle', disc(32, 32, 7)],
];

export default icon;
