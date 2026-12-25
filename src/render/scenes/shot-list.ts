/** Camera work for scenes: a list of shots that is a function of time, like the scenes themselves. */
import { Vector3 } from 'three';
import { copyPose, smooth } from '../camera/pose.ts';
import type { CameraPose } from '../camera/pose.ts';

type Point = readonly [x: number, y: number, z: number];

/** One end of a camera move. */
export interface Framing {
  eye: Point;
  target: Point;
  fov: number;
}

export interface SceneShot {
  /** Seconds at which it begins. It lasts until the next one does. */
  from: number;
  /** Writes the pose for `u`, 0 at the beginning of the shot and 1 at its end, `t` seconds into the scene. */
  frame(pose: CameraPose, u: number, t: number): void;
  /** For players who asked for less motion, the shot stands still as it is at this `u`. 'moves' if it goes on. */
  calm: number | 'moves';
  /** Out of doors, where the works are not drawn. */
  outside?: boolean;
  /** Where shadows are needed, if not around the target: the middle, and metres to each side. */
  sun?: { x: number; half: number };
}

const a = new Vector3(), b = new Vector3();

/** From one framing to another, slow at both ends. `origin` is what the numbers are measured from. */
export function move(origin: Vector3, from: Framing, to: Framing = from): SceneShot['frame'] {
  return (pose, u) => {
    const s = smooth(u);
    pose.eye.lerpVectors(a.fromArray(from.eye), b.fromArray(to.eye), s).add(origin);
    pose.target.lerpVectors(a.fromArray(from.target), b.fromArray(to.target), s).add(origin);
    pose.fov = from.fov + (to.fov - from.fov) * s;
    pose.shift.x = pose.shift.y = 0;
  };
}

/** Holds whatever pose another camera has. */
export function through(camera: { readonly pose: Readonly<CameraPose> }): SceneShot['frame'] {
  return (pose) => void copyPose(pose, camera.pose);
}

/** The shot that is on at `t`, with its number. */
export function shotAt(shots: readonly SceneShot[], t: number): number {
  let on = 0;
  while (on + 1 < shots.length && shots[on + 1]!.from <= t) on++;
  return on;
}

export function frameShots(shots: readonly SceneShot[], end: number, pose: CameraPose, t: number, calm: boolean): void {
  const on = shotAt(shots, t);
  const shot = shots[on]!;
  const until = shots[on + 1]?.from ?? end;
  const u = Math.min(1, Math.max(0, (t - shot.from) / (until - shot.from)));
  shot.frame(pose, calm && shot.calm !== 'moves' ? shot.calm : u, t);
}
