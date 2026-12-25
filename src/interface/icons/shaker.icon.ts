import type { Icon } from '../icon.ts';
import { bar, box, disc, ring } from './shapes.ts';

/** One woven beater of three loops, on `side` -1 or 1 of the middle. */
const loops = (side: -1 | 1) =>
  [[19.5, 7], [11.5, 14.5], [22, 13.5]].map(([across, y]) => ring(32 + side * across!, y!, 6.6, 3.1)).join('');

/** Two carpet beaters leaning apart like a hare's ears, on a V with the peg drum at its foot. */
const icon: Icon = [
  ['bottle', bar(13, 28, 28, 50, 6.5) + bar(51, 28, 36, 50, 6.5) + box(4, 25, 56, 5)],
  ['brass', loops(-1) + loops(1)],
  ['vermilion', bar(28, 25, 17, 13, 5) + bar(36, 25, 47, 13, 5) + disc(32, 50, 12)],
  ['navy', disc(32, 50, 8.6)],
  ['paper', disc(32, 44.6, 2) + disc(37.4, 50, 2) + disc(32, 55.4, 2) + disc(26.6, 50, 2)],
  ['brass', disc(32, 50, 2.2)],
];

export default icon;
