import type { Icon } from '../icon.ts';
import { bar, box, disc, ring } from './shapes.ts';

/** A woven carpet beater, swung down from its beam. */
const icon: Icon = [
  ['bottle', box(4, 3, 56, 7) + box(4, 3, 8, 58)],
  ['vermilion', bar(52, 9, 41, 28, 6) + disc(52, 9, 6)],
  ['brass', ring(27, 31.5, 9.5, 5) + ring(45, 42, 9.5, 5) + ring(28.5, 49, 11, 6) + bar(42, 27, 34.5, 39, 4.5)],
];

export default icon;
