/** What a feeler is told to look for: two pairs of pictures. What has to be missing is a hole in the scenery, in lilac. */
import type { Feel } from '../../sim/index.ts';
import type { Icon } from '../icon.ts';
import { box, conifer, shape } from './shapes.ts';

const GROUND = 'M0 64V50Q32 46 64 50V64Z';
const TREE = conifer(18, 52, 44);
const ROOF = shape([31, 36], [39, 21], [53, 21], [61, 36]);
const WALLS = box(35, 34, 22, 18);
const HILL = 'M0 64V54C10 52 14 18 32 18S54 52 64 54V64Z';
const HILL_SHADE = 'M32 18C50 18 54 52 64 54V64H40C46 50 43 24 32 18Z';

export const feelPictures: Readonly<Record<Feel, Icon>> = {
  clear: [['lilac-light', TREE + WALLS + ROOF], ['lime', GROUND]],
  taken: [['pine', TREE], ['paper-dark', WALLS], ['vermilion', ROOF], ['navy', box(42, 40, 7, 12)], ['lime', GROUND]],
  hill: [['lime', HILL], ['meadow', HILL_SHADE]],
  flat: [['lilac-light', HILL], ['lime', GROUND]],
};
