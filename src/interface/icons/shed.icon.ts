import type { Icon } from '../icon.ts';
import { bar, box } from './shapes.ts';

/** A tall window with a round head. */
const window = (x: number, y: number, width: number, height: number) => `M${x} ${y + height}V${y + width / 2}a${width / 2} ${width / 2} 0 0 1 ${width} 0V${y + height}Z`;

// The hall from its end: ribs under the roof, tall windows, and moonlight on the floor.
const icon: Icon = [
  ['navy', 'M3 62V29A29 27 0 0 1 61 29V62Z'],
  ['lilac', 'M10 27A22 19 0 0 1 54 27Z'],
  ['navy', bar(32, 4, 32, 28, 3) + bar(32, 28, 15, 11, 3) + bar(32, 28, 49, 11, 3)],
  ['lilac-light', window(10, 32, 9, 19) + window(27.5, 32, 9, 19) + window(45, 32, 9, 19)],
  ['navy', box(9, 41, 46, 2) + box(13.5, 32, 2, 20) + box(31, 32, 2, 20) + box(48.5, 32, 2, 20)],
  ['bottle', box(0, 55, 64, 8)],
];

export default icon;
