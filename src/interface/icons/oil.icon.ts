import type { Icon } from '../icon.ts';
import { bar, box } from './shapes.ts';

const icon: Icon = [
  ['bottle', 'M8 34H40L44 60H4Z' + box(18, 24, 12, 10)],
  ['vermilion', bar(38, 44, 56, 20, 5) + bar(55, 22, 62, 18, 4)],
  ['brass', box(14, 20, 20, 5) + 'M60 26C64 32 63 37 60 37S56 32 60 26Z' + box(7, 44, 34, 4)],
];

export default icon;
