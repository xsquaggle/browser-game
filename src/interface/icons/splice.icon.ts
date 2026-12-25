import type { Icon } from '../icon.ts';
import { bar, box } from './shapes.ts';

const icon: Icon = [
  ['paper-dark', box(2, 26, 28, 14) + box(34, 26, 28, 14)],
  ['vermilion', bar(18, 20, 28, 46, 4) + bar(27, 20, 37, 46, 4) + bar(36, 20, 46, 46, 4)],
];

export default icon;
