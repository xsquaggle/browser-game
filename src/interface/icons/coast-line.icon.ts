import type { Icon } from '../icon.ts';
import { disc, shape } from './shapes.ts';

const icon: Icon = [
  ['wheat', disc(46, 16, 9)],
  ['sky', 'M2 34Q9 28 16 34T30 34T44 34T62 34V58H2Z'],
  ['paper', shape([28, 8], [28, 36], [10, 36]) + shape([31, 14], [31, 36], [44, 36])],
  ['vermilion', 'M8 39H48L42 47H15Z'],
];

export default icon;
