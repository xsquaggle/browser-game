import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

/** A waistcoat pocket with pegs sticking out. */
const peg = (x: number, y: number) => disc(x, y, 6.5) + box(x - 3, y, 6, 26);

const icon: Icon = [
  ['brass', peg(17, 13) + peg(47, 16)],
  ['wheat', peg(32, 9)],
  ['navy', 'M6 28H58V50L46 61H18L6 50Z'],
  ['vermilion', box(4, 26, 56, 8)],
  ['paper', disc(32, 46, 3)],
];

export default icon;
