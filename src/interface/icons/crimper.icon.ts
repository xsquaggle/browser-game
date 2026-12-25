import type { Icon } from '../icon.ts';
import { around, disc } from './shapes.ts';

// Four broad lobes, the shape that it leaves behind.
const lobes = around(4, 32, 38, 11);
const flower = lobes.map(([x, y]) => disc(x, y, 8.5)).join('') + disc(32, 38, 11);

const icon: Icon = [
  ['bottle', 'M5 62V26Q5 3 32 3T59 26V62H48V28Q48 14 32 14T16 28V62Z'],
  ['bottle-dark', 'M2 56H20V62H2ZM44 56H62V62H44Z'],
  ['brass', flower],
  ['vermilion', disc(32, 38, 6)],
];

export default icon;
