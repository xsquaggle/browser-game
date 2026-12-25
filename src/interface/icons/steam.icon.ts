import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

const icon: Icon = [
  ['bottle', 'M14 62L17 40H33L36 62Z' + box(12, 36, 26, 6)],
  ['lilac', disc(28, 26, 8) + disc(40, 18, 10) + disc(52, 9, 7)],
];

export default icon;
