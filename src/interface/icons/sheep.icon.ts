import type { Icon } from '../icon.ts';
import { sheep } from './shapes.ts';

const flock = sheep(30, 56, 50);

const icon: Icon = [
  ['navy', flock.dark],
  ['lilac', flock.wool],
];

export default icon;
