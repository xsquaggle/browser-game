import type { Icon } from '../icon.ts';
import { disc, ring, box } from './shapes.ts';

const icon: Icon = [
  ['paper-dark', 'M24 6H42A22 22 0 0 1 42 50H24Z' + box(42, 44, 20, 6)],
  ['lilac', ring(24, 28, 22, 18) + ring(24, 28, 14, 10)],
  ['paper-dark', ring(24, 28, 18, 14) + ring(24, 28, 10, 5)],
  ['vermilion', disc(24, 28, 5)],
  ['bottle', 'M20 32H28L36 62H12Z'],
];

export default icon;
