/**
 * Where the works' drive is, in metres. Like the building, it is measured from the left end of the stage, on the strip's
 * surface, in the middle of it. The line shafts are measured from the start of their run instead.
 */
import { TEETH, meshing } from '../../techart/gearing.ts';
import { ROLLER } from '../../techart/drive.ts';
import { WHEEL_RADIUS } from '../measures.ts';
import type { Gear } from './gears.ts';
import { RUN } from './shed-measures.ts';

/** The dogs of the Great Wheel, from its axle. parts/wheels.ts builds them, and a test compares. */
export const DOGS = { root: 10.226, tip: 10.556, foot: 0.3, crown: 0.186, z: 3.3, axle: { x: RUN, y: -WHEEL_RADIUS.great } } as const;

/** Room between the end of a tooth and the wheel that it reaches for. */
const CLEAR = 0.05;
const pinionTip = 1.42;

/** From the Great Wheel's axle to the pinion's. */
const REACH = DOGS.root + pinionTip + CLEAR;
const pinionRoot = REACH - DOGS.tip - CLEAR;
/** The second wheel has the same thin teeth as the Great Wheel, because both turn the same fat ones. */
const ratio = TEETH.second / TEETH.pinion;
/** Pitch radius of the pinion: the two wheels touch as if they rolled on each other here. */
const pinionPitch = (REACH * TEETH.pinion) / (TEETH.pinion + TEETH.great);
const secondPitch = pinionPitch * ratio;

/** The rollers' axles, seen from the stage. The locomotive's wheels stand on them 2.03 below the strip. */
export const ROLLERS = { y: -2.03 - ROLLER.radius, x: [20.53, 23.33] } as const;

/** The shaft under the train, along x. */
export const LAY = { y: ROLLERS.y, z: 7.5, from: 20.2, radius: 0.12 } as const;

const FINE = { module: 0.09 } as const;
const finePitch = (TEETH.fine * FINE.module) / 2, crossPitch = (TEETH.cross * FINE.module) / 2;

/** The second wheel hangs under the end of the shaft, as far right as the wall allows. */
const second = { x: 53.55, y: LAY.y - finePitch - crossPitch };

/** The pinion touches both wheels, so it stands at the corner of a triangle. */
const pinion = (() => {
  const dx = second.x - DOGS.axle.x, dy = second.y - DOGS.axle.y;
  const far = Math.hypot(dx, dy), near = pinionPitch + secondPitch;
  const along = (REACH * REACH - near * near + far * far) / (2 * far);
  const aside = Math.sqrt(REACH * REACH - along * along);
  // Of the two corners the lower one.
  return { x: DOGS.axle.x + (dx * along + dy * aside) / far, y: DOGS.axle.y + (dy * along - dx * aside) / far };
})();

const direction = (from: { x: number; y: number }, to: { x: number; y: number }) => Math.atan2(to.y - from.y, to.x - from.x);

const pinionAt = meshing(Math.PI / TEETH.great, TEETH.great, direction(DOGS.axle, pinion), TEETH.pinion);
const secondAt = meshing(pinionAt, TEETH.pinion, direction(pinion, second), TEETH.second);
const fineAt = secondAt;
const crossAt = meshing(fineAt, TEETH.fine, Math.PI / 2, TEETH.cross);

const fine = (teeth: number, pitch: number, at: number): Gear => ({
  teeth, root: pitch - FINE.module * 1.05, tip: pitch + FINE.module * 0.9, foot: FINE.module * 1.64, crown: FINE.module * 0.68, at,
});

export const GEARS = {
  pinion: { teeth: TEETH.pinion, root: pinionRoot, tip: pinionTip, foot: 0.62, crown: 0.36, at: pinionAt },
  second: { teeth: TEETH.second, root: pinionPitch + secondPitch - pinionTip - CLEAR, tip: pinionPitch + secondPitch - pinionRoot - CLEAR, foot: 0.34, crown: 0.22, at: secondAt },
  fine: fine(TEETH.fine, finePitch, fineAt),
  cross: fine(TEETH.cross, crossPitch, crossAt),
} as const satisfies Record<string, Gear>;

/** Axles along z. */
export const AXLES = { pinion, second, cross: { x: second.x, y: LAY.y } } as const;

/** How far in front the wheels turn: the dogged ones in line with the Great Wheel, the fine ones before them. */
export const DEPTHS = { dogs: DOGS.z, fine: 3.78 } as const;

/** Where the governor's gears turn, in front of the shaft. Their teeth are bigger than those of the second wheel. */
const CHANGE = 0.1;
export const GOVERNOR = {
  /** It stands over the shaft where the first view still shows it, right of the train. */
  x: 48.7,
  z: 8.12,
  /** Of the gear that the shaft turns, which is also its first wheel. */
  change: { ...fine(TEETH.change, (TEETH.change * CHANGE) / 2, 0), root: 0.3, tip: 0.49, foot: 0.162, crown: 0.066 } satisfies Gear,
  /** The governor's own wheel, for each step of gearing. */
  wheel(gearing: number): Gear {
    const teeth = TEETH.governor[gearing]!;
    const pitch = (teeth * CHANGE) / 2;
    return { teeth, root: pitch - 0.1, tip: pitch + 0.09, foot: 0.164, crown: 0.068, at: meshing(0, TEETH.change, Math.PI / 2, teeth) };
  },
  /** How high over the shaft that wheel turns. The governor stands on it, so every step lifts it. */
  rise: (gearing: number) => ((TEETH.change + TEETH.governor[gearing]!) * CHANGE) / 2,
} as const;

/** The line shafts, measured from the start of their run, with x the way the strip goes. On a hanging run all of it hangs. */
export const LINE = {
  /** The shaft. It turns in one plane with the drum's axle, because the pegs have to push it across. */
  y: -0.34 - TEETH.pads / (4 * Math.PI),
  z: 4.75,
  radius: 0.1,
  /** One piece of shaft, two turns of the stripe. */
  length: 8,
  /** The drum under the strip, and the disc with two rings of pegs in front of the rail. */
  drum: { x: 1.28, radius: TEETH.pads / (4 * Math.PI), z: 2.99, disc: 4.3, rings: [0.3, 0.6] },
  slider: { radius: 0.2 },
  /** From the start of a bay to the upright at a machine's foot, and how high the box is that it goes into. */
  foot: { x: 0.38, top: -0.34, scale: 0.55 },
} as const;
