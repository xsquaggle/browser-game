import type { Icon } from '../icon.ts';
import { bar, box } from './shapes.ts';

const icon: Icon = [
  ['brass', bar(52, 6, 38, 26, 6)],
  ['vermilion', bar(39, 24, 32, 36, 11)],
  ['bottle', 'M8 30H52L47 62H13Z'],
  ['paper', 'M4 26H56V34H44V42Q40 46 37 42V34H22V38Q19 42 16 38V34H4Z'],
  ['paper-dark', box(18, 48, 24, 6)],
];

export default icon;
