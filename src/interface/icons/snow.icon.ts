import type { Icon } from '../icon.ts';
import { spokes, around, bar } from './shapes.ts';

// Two twigs on each of the six arms.
const twigs = around(6, 32, 32, 16)
  .flatMap(([x, y], i) => [-1, 1].map((side) => {
    const [tx, ty] = around(12, x, y, 11)[(i * 2 + side + 12) % 12]!;
    return bar(x, y, tx, ty, 4.5);
  }))
  .join('');

const icon: Icon = [
  ['sky', spokes(6, 32, 32, 28, 5) + twigs],
];

export default icon;
