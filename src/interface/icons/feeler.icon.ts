import type { Icon } from '../icon.ts';
import { bar, box, disc, ring } from './shapes.ts';

// A long arm that goes ahead and rolls over the land. A weight on its other end keeps it down.
const icon: Icon = [
  ['lime', 'M0 64V58Q14 48 30 58V64Z'],
  ['bottle', box(36, 58, 24, 5) + box(43, 28, 9, 32)],
  ['vermilion', bar(22, 36, 56, 18, 6.5) + disc(56, 18, 7)],
  ['brass', ring(14, 41, 13, 5) + disc(47, 24, 4.5)],
];

export default icon;
