import type { Icon } from '../icon.ts';
import { bar, box, disc, shape } from './shapes.ts';

/** The lattice between the two booms. */
const lattice = [0, 1, 2, 3, 4].map((i) => bar(5 + i * 10, 14, 10 + i * 10, 5, 2.4) + bar(10 + i * 10, 5, 15 + i * 10, 14, 2.4)).join('');

// It hangs from the roof and brings the next machine.
const icon: Icon = [
  ['navy', box(17, 14, 2, 20) + box(25, 14, 2, 20)],
  ['vermilion', box(1, 2, 54, 4) + box(1, 13, 54, 4) + lattice],
  ['bottle', box(49, 1, 14, 19)],
  ['brass', disc(22, 15, 6)],
  ['bottle', disc(22, 15, 2.4)],
  ['brass-dark', box(14, 30, 16, 8)],
  ['vermilion', box(19.4, 37, 6.6, 8) + 'M22 40.5A11 11 0 1 1 11.4 54.5L16.6 53A5.6 5.6 0 1 0 22 46Z' + shape([11.2, 55.5], [17.2, 54.5], [8.6, 46.5])],
];

export default icon;
