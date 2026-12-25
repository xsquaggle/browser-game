import type { Icon } from '../icon.ts';
import { disc, box } from './shapes.ts';

const icon: Icon = [
  ['bottle', 'M27 2H37L59 62H48L34.5 21H29.5L16 62H5Z'],
  ['brass', 'M25 20H39C40 34 43 40 52 47V52H12V47C21 40 24 34 25 20Z'],
  ['brass-dark', box(12, 48, 40, 4)],
  ['vermilion', disc(32, 17, 5)],
  ['meadow', 'M10 62Q13 54 16 58Q19 53 22 58Q25 53 28 58Q32 53 35 58Q38 53 41 58Q44 53 47 58Q51 54 54 62Z'],
];

export default icon;
