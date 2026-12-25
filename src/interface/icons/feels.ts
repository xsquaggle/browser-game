/** What a feeler is told to look for: pictures of the land, with dots where something has to be missing. */
import type { Feel } from '../../sim/index.ts';
import type { Icon } from '../icon.ts';
import { box, conifer, disc, shape } from './shapes.ts';

const GROUND = 'M0 64V48Q32 44 64 48V64Z';
const HILL = 'M0 64V54C10 52 14 20 32 20S54 52 64 54V64Z';
const HILL_SHADE = 'M32 20C50 20 54 52 64 54V64H40C46 50 43 26 32 20Z';

const dots = (...points: readonly (readonly [x: number, y: number])[]) => points.map(([x, y]) => disc(x, y, 2.5)).join('');

export const feelPictures: Readonly<Record<Feel, Icon>> = {
  clear: [
    ['lime', GROUND],
    ['lilac', dots([32, 8], [26, 16], [38, 16], [21, 25], [43, 25], [16, 34], [48, 34], [25, 39], [39, 39])],
  ],
  taken: [
    ['pine', conifer(20, 50, 40)],
    ['paper-dark', box(36, 34, 19, 16)],
    ['vermilion', shape([32, 35], [39, 22], [52, 22], [59, 35])],
    ['navy', box(43, 39, 6, 11)],
    ['lime', GROUND],
  ],
  hill: [['lime', HILL], ['meadow', HILL_SHADE]],
  flat: [
    ['lilac', dots([6, 41], [12, 33], [17, 24], [24, 17], [33, 15], [42, 18], [48, 25], [53, 34], [59, 41])],
    ['lime', GROUND],
    ['meadow', box(0, 56, 64, 8)],
  ],
};
