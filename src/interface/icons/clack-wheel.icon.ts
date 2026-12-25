import type { Icon } from '../icon.ts';
import { around, bar, disc, ring } from './shapes.ts';

const teeth = around(8, 28, 34, 23).map(([x, y]) => disc(x, y, 4)).join('');

const icon: Icon = [
  ['vermilion', ring(28, 34, 20, 14) + teeth],
  ['bottle', disc(28, 34, 5) + bar(28, 34, 28, 62, 6)],
  ['brass', bar(62, 14, 44, 26, 8) + disc(44, 26, 6)],
];

export default icon;
