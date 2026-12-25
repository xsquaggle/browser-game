import type { Icon } from '../icon.ts';
import { bar, disc } from './shapes.ts';

/** A spot on the mitten, which leans to the right: so far up from its wrist, and so far across towards the thumb. */
const at = (up: number, across: number): [number, number] => [20 + up * 0.5 + across * 0.866, 46 - up * 0.866 + across * 0.5];
/** A sausage from one spot to another. */
const pad = (from: [number, number], to: [number, number], r: number) => disc(...from, r) + bar(...from, ...to, 2 * r) + disc(...to, r);

// A mitten for a carpet beater, tied on at the wrist: it knocks things over and leaves the land alone.
const icon: Icon = [
  ['vermilion', bar(...at(0, 0), ...at(-17, 0), 7)],
  ['lilac', pad(at(14, 0), at(30, 0), 12.5) + pad(at(9, 8), at(13, 18.5), 5) + pad(at(13, 18.5), at(21, 21), 5) + bar(...at(-5, 0), ...at(12, 0), 17)],
  ['lilac-light', pad(at(19, -4.5), at(31, -4.5), 5)],
  ['vermilion', bar(...at(2.5, -10), ...at(2.5, 10), 5.5)],
  ['brass', disc(...at(2.5, 9), 4.8)],
];

export default icon;
