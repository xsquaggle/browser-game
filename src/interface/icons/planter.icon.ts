import type { Icon } from '../icon.ts';
import { around, bar, disc, ring, shape, spokes } from './shapes.ts';

// A star of trees, each with its crown outwards.
const roots = around(6, 32, 28, 13);
const trees = around(6, 32, 28, 27).map(([x, y], i) => {
  const [rootX, rootY] = roots[i]!;
  const [across, along] = [(y - rootY) * 0.48, (x - rootX) * 0.48];
  return shape([x, y], [rootX - across, rootY + along], [rootX + across, rootY - along]);
}).join('');

const icon: Icon = [
  ['pine', trees],
  ['bottle', bar(32, 30, 13, 62, 7) + bar(32, 30, 51, 62, 7)],
  ['vermilion', ring(32, 28, 13, 8.5) + spokes(6, 32, 28, 11, 3.5)],
  ['brass', disc(32, 28, 5)],
];

export default icon;
