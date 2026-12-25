import type { Icon } from '../icon.ts';
import { bar, box, conifer, disc, shape } from './shapes.ts';

// A mallet that comes down on whatever was just put there.
const icon: Icon = [
  ['lime', 'M0 64V56Q18 50 36 56V64Z'],
  ['pine', conifer(18, 57, 24)],
  ['bottle', box(42, 58, 20, 5) + box(48, 30, 8, 30)],
  ['vermilion', bar(52, 33, 20, 17, 6)],
  ['timber', shape([4, 10], [24, 2], [33, 24], [13, 32])],
  ['brass', shape([8.8, 21.6], [28.8, 13.6], [30.6, 18], [10.6, 26]) + disc(52, 33, 5.5)],
];

export default icon;
