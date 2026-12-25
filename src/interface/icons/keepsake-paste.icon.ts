import type { Icon } from '../icon.ts';
import { bar, box, shape } from './shapes.ts';

/** One jar, with a label that promises a lot. */
const chevron = (x: number) => shape([x, 38], [x + 5, 38], [x + 11, 45], [x + 5, 52], [x, 52], [x + 6, 45]);

const icon: Icon = [
  ['brass', bar(48, 1, 40, 14, 5)],
  ['bottle', 'M16 22H48Q56 24 56 32V56Q56 62 50 62H14Q8 62 8 56V32Q8 24 16 22Z'],
  ['vermilion', box(12, 11, 40, 11)],
  ['paper', box(14, 33, 36, 24)],
  ['vermilion', chevron(20) + chevron(32)],
];

export default icon;
