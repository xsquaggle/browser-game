import type { Icon } from '../icon.ts';
import { bar, box, disc, shape } from './shapes.ts';

// The snow plough of a locomotive, half from the front: two wings meet in one edge and shove off whatever stands there.
const icon: Icon = [
  ['bottle', box(22, 1, 34, 9)],
  ['vermilion', bar(39, 8, 39, 26, 10)],
  ['brass-dark', 'M27 25L10 17C10 34 8 44 1 52L16 63C23 51 27 40 27 25Z'],
  ['brass', 'M27 25L55 16C55 32 57 42 63 49L16 63C23 51 27 40 27 25Z'],
  ['paper-dark', shape([10, 14], [27, 22], [27, 30], [9.8, 21]) + shape([27, 22], [55, 13], [55.2, 20], [27, 30])],
  ['vermilion', disc(39, 7, 6)],
  ['brass', disc(39, 7, 2.4)],
];

export default icon;
