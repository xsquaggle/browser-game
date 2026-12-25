/** Sizes of the splicer, counted from where the strip begins on the Undercroft's floor run. Its animation repeats some. */
import { WHEEL_RADIUS } from '../measures.ts';
import { LEVEL, SHED } from './shed-measures.ts';

export const SPLICER = {
  /** The cellar floor, as seen from the strip. */
  floor: SHED.cellar - LEVEL.floor,
  /** The last wheel of the loop, which the trolley brings along and carries from then on. */
  axle: { x: -4, y: -WHEEL_RADIUS.small },
  /** Its two side frames run on rails this far from the middle, through a tunnel in the left wall. */
  gauge: 4.75,
  /** Where the needle comes down. */
  needle: -1.05,
  /** Radius of the trolley's own wheels, and where their axles are. */
  wheel: 1.1,
  axles: [-10.6, -1.9],
  /** Where its lever turns: on the front end of the trolley, where the player can see it while the splicer waits. `z` is its near side. */
  lever: { x: -1.75, y: SHED.cellar - LEVEL.floor + 3.15, z: 5.67, length: 3.35 },
  /** Centre of the hand wheel, and how far off centre its pin is. */
  hand: { x: -10.5, y: 4.55, pin: 0.5 },
} as const;
