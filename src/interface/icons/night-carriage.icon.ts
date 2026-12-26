import type { Icon } from '../icon.ts';
import { box, disc } from './shapes.ts';

/** From the middle of a window to the edge of the picture. */
const windows = [18, 46];
/** A passenger hanging in one: the coat under the ceiling that is a floor, and the head below. */
const hanging = (x: number) => `M${x - 5} 23H${x + 5}L${x + 2.6} 30H${x - 2.6}Z`;

// The sleeping car hangs from its rail, wheels up and roof down. A nightcap points the way that everything falls.
const icon: Icon = [
  ['bottle', box(1, 9, 62, 4)],
  ['brass', [12, 23, 41, 52].map((x) => disc(x, 9, 5)).join('')],
  ['vermilion', [12, 23, 41, 52].map((x) => disc(x, 9, 2)).join('')],
  ['navy', box(3, 15, 58, 29)],
  ['wheat', windows.map((x) => box(x - 10, 21, 20, 16)).join('')],
  ['bottle', hanging(46)],
  ['plum', hanging(18) + disc(46, 32, 3.6)],
  ['lilac', 'M0 42H64L61 50H3Z'],
  ['vermilion', 'M13 29H23L20.4 56H15.6Z'],
  ['lilac-light', 'M13.5 34H22.5L22 39H14ZM14.5 44H21.5L21 49H15Z'],
  ['brass', 'M16.4 55H19.6L22.6 63H13.4Z'],
];

export default icon;
