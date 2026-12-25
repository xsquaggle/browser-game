/** The pictures of the splice, in metres from the left end of the stage. The Undercroft's floor run begins right below it. */
import { Vector3 } from 'three';
import { mixPoses, smooth, createPose } from '../../camera/pose.ts';
import type { CameraPose } from '../../camera/pose.ts';
import { clamp, mix, share } from '../ending/plan.ts';
import { move, through } from '../shot-list.ts';
import type { Framing, SceneShot } from '../shot-list.ts';
import { BEATS, OPENS_FIRST, ranAt } from './plan.ts';

/** The splicer waits, with the roll in front of it. The lever is at the lower left. */
const AT_THE_LEVER: readonly [Framing, Framing] = [
  { eye: [3.5, -17.5, 21], target: [-3.6, -17.6, 0], fov: 40 },
  { eye: [2.5, -16.8, 19], target: [-3.2, -17.2, 0], fov: 40 },
];
/** The last wheel from the front left, where the paper is seen as it climbs up on it. */
const AT_THE_WHEEL: Framing = { eye: [-14, -12.5, 17], target: [-4.8, -16.8, 0], fov: 40 };
/** From the same side, both ends of the strip under the needle. */
const AT_THE_SEAM: readonly [Framing, Framing] = [
  { eye: [-9, -10.6, 13.4], target: [-0.5, -14.9, 0], fov: 36 },
  { eye: [-7.8, -10.8, 11.8], target: [-0.7, -14.8, 0], fov: 35 },
];
/** The whole loop, with the train on top of it. */
const ALL_OF_IT: readonly [Framing, Framing] = [
  { eye: [16, -10, 62], target: [18, -8.5, 0], fov: 38 },
  { eye: [16, -8, 68], target: [18, -8, 0], fov: 38 },
];

/** When the end has come over the top of the last wheel. */
const CLOSER = 5.75;

const near = createPose(), far = createPose();

/** `seat` is where the player sits in the carriage. */
export function spliceShots(origin: Vector3, seat: { readonly pose: Readonly<CameraPose> }, from: number): SceneShot[] {
  const seam = move(origin, ...AT_THE_SEAM);
  const wheel = move(origin, AT_THE_WHEEL);
  /**
   * Beside the end of the strip while it runs, until the last wheel is in the picture. There the camera
   * waits for it. It turns away from the red knob of the bar only when that is almost there.
   */
  const along: SceneShot['frame'] = (pose, _u, t) => {
    const ran = ranAt(t, from);
    const x = clamp(40 - Math.max(ran, -4), 2, 44);
    near.eye.set(x + mix(2, -3, smooth(share(t, BEATS.end, BEATS.end + 1.4))), -21.4, 13).add(origin);
    near.target.set(x + 0.7, -19.8, 0).add(origin);
    near.fov = 44;
    wheel(far, 0, t);
    mixPoses(pose, near, far, smooth(share(t, BEATS.wheel - 1.3, BEATS.wheel)));
    pose.target.lerpVectors(near.target, far.target, smooth(share(t, BEATS.wheel - 0.75, BEATS.wheel)));
  };
  /** The end is over the top, and the camera goes in to where it will lie. */
  const closer: SceneShot['frame'] = (pose, _u, t) => {
    wheel(near, 0, t);
    seam(far, 0, t);
    mixPoses(pose, near, far, smooth(share(t, CLOSER, BEATS.closes)));
  };
  return [
    // Only if the Undercroft has to open first.
    { from: -OPENS_FIRST, frame: move(origin, ALL_OF_IT[1], ALL_OF_IT[0]), calm: 0 },
    { from: 0, frame: move(origin, ...AT_THE_LEVER), calm: 0 },
    { from: BEATS.pit, frame: along, calm: 'moves' },
    { from: CLOSER, frame: closer, calm: 1 },
    { from: BEATS.closes, frame: seam, calm: 0 },
    { from: BEATS.loop, frame: move(origin, ...ALL_OF_IT), calm: 1 },
    { from: BEATS.carriage, frame: through(seat), calm: 'moves' },
  ];
}

/** For players who asked for less motion, the camera waits for the end at every place that it passes. */
export function calmSpliceShots(origin: Vector3, seat: { readonly pose: Readonly<CameraPose> }, from: number): SceneShot[] {
  const [opens, lever, along, , seam, ...rest] = spliceShots(origin, seat, from) as [SceneShot, SceneShot, SceneShot, SceneShot, SceneShot, ...SceneShot[]];
  const at = (t: number, until: number): SceneShot => {
    const pose = createPose();
    along.frame(pose, 0, until);
    return { from: t, frame: through({ pose }), calm: 0 };
  };
  return [opens, lever, at(BEATS.pit, BEATS.end), at(BEATS.end + 0.8, BEATS.end + 1.4), at(BEATS.trolley + 0.2, BEATS.wheel), { ...seam, from: CLOSER + 0.2 }, ...rest];
}

