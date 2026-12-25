import type { Icon } from '../icon.ts';
import { box, disc, shape } from './shapes.ts';

// Two of them from behind, looking out: the top hat and the sailor cap.
const icon: Icon = [
  ['plum', 'M1 64V54Q2 43 20 42Q38 43 39 54V64Z'],
  ['timber', disc(20.5, 34, 9.6) + box(15, 38, 11, 8)],
  ['lilac', 'M9 45Q20 38 32 45L29 50Q20 45 12 50Z'],
  ['navy', shape([8, 3], [33, 3], [31, 26], [10, 26]) + 'M0 25H41Q38 33 20 33T0 25Z'],
  ['vermilion', box(9.7, 19, 21.7, 4.5)],
  ['bottle', 'M36 64V60Q37 52 49 52Q62 52 63 60V64Z'],
  ['timber', disc(49, 45, 9)],
  ['navy', box(39, 37, 20, 6) + shape([50, 42], [56, 42], [58, 54], [53, 52])],
  ['lilac-light', 'M34 36C32 25 66 25 64 36C62 40 36 40 34 36Z'],
  ['vermilion', disc(49, 27, 4.5)],
];

export default icon;
