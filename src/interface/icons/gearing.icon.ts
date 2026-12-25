import type { Icon } from '../icon.ts';
import { around, bar, ring, disc } from './shapes.ts';

/** A gear with broad teeth. */
function gear(x: number, y: number, r: number, teeth: number): string {
  const outer = around(teeth, x, y, r + 4);
  return ring(x, y, r, r * 0.55) + outer.map(([tx, ty]) => bar(x + (tx - x) * 0.75, y + (ty - y) * 0.75, tx, ty, r * 0.42)).join('');
}

const icon: Icon = [
  ['brass', gear(22, 38, 16, 9)],
  ['vermilion', gear(46, 18, 11, 8)],
  ['bottle', disc(22, 38, 4) + disc(46, 18, 3)],
];

export default icon;
