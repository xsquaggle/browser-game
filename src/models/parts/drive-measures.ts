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

/** The shaft under the train, along x. Up to `quiet` its stripe keeps to the shade of the train. */
export const LAY = { y: ROLLERS.y, z: 7.5, from: 20.2, quiet: 40.6, radius: 0.17 } as const;

/**
 * The two ends of the pipe that brings the steam from the organ to the locomotive. Everything between them lies under the
 * yard and the trestle, so that nothing runs beside the shaft and looks as if it carried the power.
 */
export const STEAM = { radius: 0.13, organ: { y: -2.75, ground: -3.7 }, train: { x: 18.3, under: -3.08, from: 4.4, z: 7.36, top: -1.75 } } as const;

const FINE = { module: 0.09 } as const;
const finePitch = (TEETH.fine * FINE.module) / 2, crossPitch = (TEETH.cross * FINE.module) / 2;

/** The second wheel hangs under the end of the shaft, as far right as the first view shows. */
const second = { x: 53.1, y: LAY.y - finePitch - crossPitch };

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

/** Size of the governor's teeth, against those of the second wheel's 0.09. */
const CHANGE = 0.1;
const changing = (teeth: number, angle: number): Gear => {
  const pitch = (teeth * CHANGE) / 2;
  return { teeth, root: pitch - 0.1, tip: pitch + 0.09, foot: 0.162, crown: 0.066, at: angle };
};
/** From the wheel on the cross shaft to the governor's gear. */
const spread = (gearing: number) => ((TEETH.gearing[gearing]! + TEETH.governor) * CHANGE) / 2;

/** The governor stands behind the second wheel, where nothing but wall is behind it. */
export const GOVERNOR = {
  /** Its two gears, and its spindle. */
  z: 2.72,
  spindle: 2.1,
  x: second.x + 0.55,
  /** How high over the cross shaft its gear turns. Every bigger wheel pushes it, and the whole governor, further up. */
  rise: (gearing: number) => Math.sqrt(spread(gearing) ** 2 - 0.55 ** 2),
  /** The wheel on the cross shaft after so many steps of gearing, and the gear that it turns. */
  wheel: (gearing: number) => changing(TEETH.gearing[gearing]!, 0),
  gear: (gearing: number) => changing(TEETH.governor, meshing(0, TEETH.gearing[gearing]!, Math.atan2(GOVERNOR.rise(gearing), 0.55), TEETH.governor)),
} as const;

/** The line shafts, measured from the start of their run, with x the way the strip goes. On a hanging run all of it hangs. */
export const LINE = {
  /** The shaft. It turns in one plane with the drum's axle, because the pegs have to push it across. */
  y: -0.34 - TEETH.pads / (4 * Math.PI),
  /** Whatever is fitted to a machine turns in front of it, from 4.8 on. */
  z: 4.6,
  radius: 0.1,
  /** One piece of shaft, a bay long, which is one turn of the stripe. */
  length: 4,
  /** The drum under the strip, and the disc with two rings of pegs in front of the rail. */
  drum: { x: 0.85, radius: TEETH.pads / (4 * Math.PI), z: 2.99, disc: 4.15, rings: [0.3, 0.6] },
  slider: { radius: 0.2 },
  /** From the start of a bay to the upright at a machine's foot, and how high the box is that it goes into. */
  foot: { x: 0.38, top: -0.34, scale: 0.55 },
} as const;

/** At the free end of a line shaft, so far before the end of the run. `z` is from the shaft to the middle of the wheel. */
export const FLYWHEEL = { end: 1, radius: 0.92, rim: 0.14, z: 0.55, spokes: 3, weight: 0.22 } as const;
