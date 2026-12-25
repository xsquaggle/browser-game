/** Where the camera is from the cut to the next shed. Metres from the left end of the stage. */
import { Vector3 } from 'three';
import type { CarriageCamera } from '../../camera/carriage-camera.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { move, through } from '../shot-list.ts';
import type { Framing, SceneShot } from '../shot-list.ts';
import { BEATS, CARD, ease, mix, runOutAt, share } from './plan.ts';
import { OVER_STRIP } from './silence.ts';

/** The card lies on the left third of the picture, so the window moves over by this much, in halves of the frame. */
const ASIDE = 1 / 3;

/** The far end of the land comes to the doors. */
const OUT = BEATS.run + 4.4;
/** The best of the land may pass the window from and until then, and else about there. */
export const BEST = { from: BEATS.go + 26.4, to: BEATS.go + 31.6, else: BEATS.go + 28 } as const;

/** The camera sits down in the carriage, and the train is about to go. */
export const SEATED = BEATS.go - 1.2;

/** `whole` is how many metres of land go out through the doors, and at `best` its best passes the window. */
export function crossingShots(origin: Vector3, seat: CarriageCamera, whole: number, best: number): SceneShot[] {
  const still = (from: number, framing: Framing, outside = false): SceneShot => ({ from, frame: move(origin, framing), calm: 0, outside });
  const moving = (from: number, a: Framing, b: Framing, calm: number, outside = false): SceneShot => ({ from, frame: move(origin, a, b), calm, outside });
  const window = (from: number, outside: boolean): SceneShot => ({ from, frame: through(seat), calm: 'moves', outside });

  /** Turns with the far end of the land, from the doors that it leaves to those that it lies down before. */
  const out: (pose: CameraPose, t: number) => void = (pose, t) => {
    const back = ease(share(t, OUT + 0.4, OUT + 9.6));
    pose.eye.set(mix(-70, -84, back), mix(2.4, 13, back), mix(17, 44, back)).add(origin);
    // It takes a while to notice, and then it has some way to make up.
    const end = -runOutAt(t, whole);
    pose.target.set(mix(-48, end + 14, ease(share(t, OUT + 0.6, OUT + 4.1))), mix(3.2, 5, back), 0).add(origin);
    pose.fov = 44;
    pose.shift.x = pose.shift.y = 0;
  };

  return [
    // The blades meet, in the same picture in which they waited. Then a look into the gap. Two ends, for the first time.
    moving(0, OVER_STRIP, { eye: [-7.8, 7.4, 9.5], target: [-0.4, 0.4, 0], fov: 40 }, 1),
    // A dark hall and a bright doorway. Nothing moves in this picture but the doors and the paper.
    still(BEATS.doors - 0.4, { eye: [-18.6, 2.6, 1.5], target: [-40, 3.5, 1.5], fov: 46 }),
    // The whole works run backwards.
    moving(BEATS.run - 0.4, { eye: [14, -2, 88], target: [9, -7, 0], fov: 38 }, { eye: [8, -2, 84], target: [2, -6, 0], fov: 38 }, 0),
    // Out it comes, into the day, and the camera goes with it to the doors of the next shed.
    { from: OUT, frame: (pose, u) => out(pose, mix(OUT, OUT + 5.6, u)), calm: 0.2, outside: true },
    { from: OUT + 5.6, frame: (pose, u) => out(pose, mix(OUT + 5.6, BEATS.laid + 1, u)), calm: 1, outside: true },
    // The chains fall, and the locomotive comes down off its rollers.
    still(BEATS.laid + 0.8, { eye: [19.5, -0.9, 12.5], target: [25, -1.5, 5.3], fov: 29 }),
    still(BEATS.lower + 1.2, { eye: [11, -0.2, 15.5], target: [23, 0, 5.3], fov: 36 }),
    window(SEATED, false),
    // The tower turns into a line.
    still(BEATS.go + 7, { eye: [55, 3.6, 28], target: [10, 2.6, 1.4], fov: 42 }),
    moving(BEATS.go + 18, { eye: [-104, 11, 28], target: [-46, 3.4, 1.5], fov: 33 }, { eye: [-104, 10, 26], target: [-50, 3, 2], fov: 33 }, 0.5, true),
    window(best - 4.4, true),
    { ...moving(best + 3.8, { eye: [-80, 19, 34], target: [-190, 8, -2], fov: 42 }, { eye: [-90, 23, 36], target: [-190, 8, -2], fov: 42 }, 0.6, true), sun: { x: -170, half: 120 } },
    // The last picture of this run. It moves over for the card.
    { from: BEATS.go + 39.4, frame: (pose, _u, t) => { through(seat)(pose, 0, t); pose.shift.x += ASIDE * ease(share(t, CARD - 1.6, CARD)); }, calm: 'moves', outside: true },
  ];
}
