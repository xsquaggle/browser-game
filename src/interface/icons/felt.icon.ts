import type { Icon } from '../icon.ts';
import { around, bar, disc } from './shapes.ts';

const wool = disc(35, 23, 17) + around(9, 35, 23, 15.5).map(([x, y]) => disc(x, y, 7)).join('');

// A carpet beater in a thick woollen mitten, laced at the wrist: it knocks things over and leaves the land alone.
const icon: Icon = [
  ['bottle', bar(22, 40, 9, 62, 7)],
  ['brass', bar(26, 34, 17.5, 48.5, 7)],
  ['lilac', wool],
  ['lilac-light', disc(31, 18, 8) + disc(41, 15, 6) + disc(27, 28, 5)],
  ['lilac', bar(28, 35, 20.5, 47.5, 15)],
  ['vermilion', bar(16.6, 38.6, 30.6, 47, 4) + disc(33, 48.5, 4) + bar(33, 48, 42, 52, 3) + bar(33, 48, 36, 58, 3)],
];

export default icon;
