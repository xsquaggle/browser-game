import type { Icon } from '../icon.ts';
import { bar, disc, ring } from './shapes.ts';

/** Coins in the cap, and one that is still falling. */
const coins = [[15, 22], [29, 20.5], [22, 6.4]] as const;

// The cap, turned over for the fares, and the only arm that anybody has seen.
const icon: Icon = [
  ['bottle-dark', 'M9 29C2 26 -1 18 1 9C5 15 9 19 16 22V29Z'],
  ['brass', coins.map(([x, y]) => disc(x, y, 6.2)).join('')],
  ['brass-dark', coins.map(([x, y]) => ring(x, y, 4, 2.4)).join('')],
  ['navy', 'M8 28H42Q46 33 43 38Q36 45 25 45T8 38Q5 33 8 28Z'],
  ['vermilion', bar(8, 25.5, 42, 25.5, 6)],
  ['navy', bar(43, 41, 57, 57, 14)],
  ['brass', bar(41.5, 47, 51.5, 38, 3.6)],
  ['lilac', disc(38, 36, 8.4) + bar(38, 33, 30, 28, 6.6) + disc(30, 28, 3.3) + bar(37, 39, 27, 37.5, 6) + disc(27, 37.5, 3)],
  ['brass', disc(56, 56, 7.6)],
  ['vermilion-dark', disc(56, 56, 3.5)],
];

export default icon;
