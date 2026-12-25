import type { Icon } from '../icon.ts';
import { box, shape } from './shapes.ts';

/** Three who always travel together: bowler, top hat and boater. */
const head = (x: number, y: number) => `M${x - 8} ${y}C${x - 8} ${y - 6} ${x + 8} ${y - 6} ${x + 8} ${y}C${x + 8} ${y + 9} ${x + 5} ${y + 13} ${x} ${y + 13}S${x - 8} ${y + 9} ${x - 8} ${y}Z`;
const coat = (x: number, y: number) => `M${x - 11} 62V${y + 10}Q${x - 10} ${y} ${x} ${y}T${x + 11} ${y + 10}V62Z`;

const icon: Icon = [
  ['bottle', coat(13, 44)],
  ['vermilion', coat(51, 44)],
  ['paper-dark', head(13, 31) + head(51, 31)],
  ['bottle-dark', 'M5 28C5 14 21 14 21 28Z' + box(2, 26, 22, 4)],
  ['wheat', box(43, 19, 16, 8) + box(39, 26, 24, 4)],
  ['navy', coat(32, 38)],
  ['paper-dark', head(32, 25)],
  ['navy', shape([23, 2], [41, 2], [40, 20], [24, 20]) + box(18, 19, 28, 4)],
  ['vermilion', box(24, 14, 16, 4)],
];

export default icon;
