import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

const icon: Icon = [
  ['bottle', box(9, 30, 4, 32) + box(51, 30, 4, 32) + box(5, 28, 54, 5)],
  ['lilac', disc(20, 18, 11) + disc(34, 13, 12) + disc(47, 19, 9) + box(14, 18, 38, 9)],
  ['brass', 'M16 33H48L43 41H21Z'],
  ['sky', disc(24, 47, 2.6) + disc(33, 46, 2.6) + disc(41, 48, 2.6) + disc(20, 55, 2.6) + disc(29, 56, 2.6) + disc(38, 56, 2.6) + disc(46, 55, 2.6)],
];

export default icon;
