import type { Icon } from '../icon.ts';
import { box } from './shapes.ts';

/** Steps, from the left at the top down into the dark. */
const steps = [0, 1, 2, 3].map((i) => box(13 + i * 9.5, 27 + i * 9, 9.6, 35 - i * 9)).join('');

const icon: Icon = [
  ['bottle', 'M3 62V31A29 29 0 0 1 61 31V62Z'],
  ['navy', 'M13 62V31A19 19 0 0 1 51 31V62Z'],
  ['brass', steps],
  ['vermilion', 'M26 1H38L36 14H28Z'],
];

export default icon;
