import type { Icon } from '../icon.ts';
import { bar, box, conifer, disc } from './shapes.ts';

// A mallet that comes down on whatever was just put there. Its head lies across the end of the handle.
const icon: Icon = [
  ['lime', 'M0 64V57Q18 51 36 57V64Z'],
  ['pine', conifer(18, 58, 26)],
  ['bottle', box(42, 58, 20, 5) + box(48, 24, 8, 36)],
  ['vermilion', bar(54, 22, 20, 13, 6)],
  ['timber', bar(21, 0, 17.4, 24, 15)],
  ['brass', bar(17.4, 24, 16.5, 30, 17) + disc(52, 22, 5.5)],
];

export default icon;
