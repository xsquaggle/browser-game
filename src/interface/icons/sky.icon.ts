import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

/** Where the cloth hangs from its batten. */
const hooks = [6, 23.3, 40.6, 58];

// A painted cloth on a batten, with the sun on a wire in front of it.
const icon: Icon = [
  ['navy', box(1, 3, 62, 5) + hooks.map((x) => box(x - 0.9, 7, 1.8, 8)).join('')],
  ['sky', 'M6 13Q14.6 21 23.3 13Q32 21 40.6 13Q49 21 58 13V42H6Z'],
  ['paper-dark', box(6, 41, 52, 9)],
  ['wheat', 'M6 50H58V61Q45 57 32 60T6 60Z'],
  ['navy', box(31.2, 7, 1.7, 20)],
  ['brass', disc(32, 34, 9.5) + hooks.map((x) => disc(x, 13, 2.6)).join('')],
];

export default icon;
