/** The passengers as they appear beside what they say: an egg of a head under a hat, and no face. */
import type { Icon, IconInk } from '../icon.ts';
import type { Voice } from '../../words/index.ts';
import { box, disc, shape } from './shapes.ts';

const HEAD = 'M16 34C16 24 48 24 48 34C48 48 42 58 32 58S16 48 16 34Z';
const HEAD_SHADE = 'M34 27C44 27 48 30 48 34C48 48 42 58 32 58C40 52 42 38 34 27Z';

const hats: Readonly<Record<Voice, readonly [IconInk, string][]>> = {
  sailor: [
    ['navy', shape([46, 26], [60, 38], [53, 46], [43, 31])],
    ['lilac-light', 'M7 22C4 8 60 8 57 22C55 28 9 28 7 22Z'],
    ['navy', box(14, 24, 36, 7)],
    ['vermilion', disc(32, 8, 7)],
  ],
  bobble: [
    ['vermilion', 'M14 32C14 12 50 12 50 32Z'],
    ['lilac-light', disc(32, 9, 7) + box(12, 26, 40, 8)],
  ],
  topper: [
    ['navy', shape([16, 3], [48, 3], [45, 30], [19, 30]) + 'M7 27H57Q54 34 32 34T7 27Z'],
    ['vermilion', box(18.6, 21, 26.8, 5)],
  ],
  bowler: [
    ['bottle-dark', 'M16 29C16 6 48 6 48 29Z' + 'M8 26Q32 32 56 26Q55 35 32 35T8 26Z'],
    ['brass', 'M16 24Q32 29 48 24V28Q32 33 16 28Z'],
  ],
  'wide-brim': [
    ['plum', 'M20 26C20 12 44 12 44 26Z' + 'M0 27Q32 17 64 27Q58 36 32 34T0 27Z'],
    ['lilac', disc(44, 21, 6)],
  ],
  cap: [
    ['timber', 'M11 28C10 14 50 10 53 27L51 32H13Z'],
    ['brass-dark', 'M34 30Q50 24 60 33Q50 38 34 35Z'],
  ],
  boater: [
    ['wheat', box(17, 13, 30, 15) + 'M7 26H57V32H7Z'],
    ['vermilion', box(17, 20, 30, 6)],
  ],
  pillbox: [
    ['vermilion', 'M17 17Q32 12 47 17V31Q32 36 17 31Z'],
    ['vermilion-dark', 'M17 17Q32 12 47 17Q32 22 17 17Z'],
  ],
  cornette: [
    ['lilac-light', shape([32, 14], [2, 4], [10, 26], [18, 34]) + shape([32, 14], [62, 4], [54, 26], [46, 34]) + 'M16 34C16 8 48 8 48 34Z'],
    ['lilac', shape([32, 14], [62, 4], [46, 30])],
  ],
  feather: [
    ['pine', 'M18 28C20 8 30 14 34 12S46 14 47 28Z' + 'M8 27Q32 34 56 27L52 35Q32 38 12 35Z'],
    ['brass', 'M42 28C42 14 52 4 58 2C60 12 54 24 46 29Z'],
  ],
  turban: [
    ['brass', 'M10 26C8 8 56 8 54 26C54 36 44 34 32 34S10 36 10 26Z'],
    ['brass-dark', 'M14 18Q34 14 50 32L42 33Q32 22 12 24Z'],
    ['vermilion', disc(32, 17, 4)],
  ],
  scarf: [
    ['bottle', 'M12 38C10 10 54 10 52 38L48 50Q50 30 32 27Q14 30 16 50Z' + shape([26, 56], [38, 56], [44, 64], [20, 64])],
    ['brass', disc(20, 24, 2.4) + disc(32, 19, 2.4) + disc(44, 24, 2.4) + disc(15, 35, 2.4) + disc(49, 35, 2.4)],
  ],
};

export function passengerIcon(voice: Voice): Icon {
  return [['paper-dark', HEAD], ['brass-dark', HEAD_SHADE], ...hats[voice]];
}
