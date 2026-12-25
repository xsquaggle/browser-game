import type { Icon } from '../icon.ts';
import { around, disc, ring } from './shapes.ts';

// The fourth and the seventh are out.
const pegs = around(8, 32, 34, 15.5).filter((_, i) => i !== 3 && i !== 6).map(([x, y]) => disc(x, y, 4.6)).join('');

const icon: Icon = [
  ['navy', disc(32, 34, 24)],
  ['vermilion', ring(32, 34, 28, 23)],
  ['paper', pegs],
  ['brass', disc(32, 34, 6) + 'M25 0H39L32 11Z'],
];

export default icon;
