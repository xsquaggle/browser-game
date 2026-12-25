import type { Icon } from '../icon.ts';
import { box, disc, ring, spokes } from './shapes.ts';

const icon: Icon = [
  ['vermilion', ring(26, 32, 22, 16) + spokes(6, 26, 32, 18, 4)],
  ['bottle', disc(26, 32, 6) + box(4, 56, 56, 6)],
  ['brass', 'M50 32L62 32L56 22ZM54 32H58V44H54ZM50 44H62L56 54Z'],
];

export default icon;
