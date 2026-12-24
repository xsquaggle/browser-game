/** Camera moves that play by themselves. Pure functions of time, so any moment can be drawn. */
import { MathUtils, Vector3 } from 'three';
import { CARRIAGE } from '../works.ts';
import type { Works } from '../works.ts';
import { keepClear } from './keep-clear.ts';
import { copyPose, createPose, smooth } from './pose.ts';
import type { CameraPose } from './pose.ts';

export interface Shot {
  seconds: number;
  /** Writes the pose `seconds` into the shot. Called every frame, so it can follow moving things. */
  frame(pose: CameraPose, seconds: number): void;
}

/** One stop of a camera move. */
export interface Key {
  /** Seconds from the start. */
  at: number;
  eye: readonly [x: number, y: number, z: number];
  target: readonly [x: number, y: number, z: number];
  fov?: number;
}

/**
 * A smooth move through a list of stops. It comes to rest at the first and the last, and passes
 * through the others without slowing down. For a move that follows something, write a Shot.
 */
export function throughKeys(keys: readonly Key[]): Shot {
  const last = keys[keys.length - 1];
  if (!last || keys.length < 2) throw new Error('A camera move needs at least two keys');
  if (keys.some((key, i) => i > 0 && key.at <= keys[i - 1]!.at)) throw new Error('Camera keys must be in order of time');
  const values = keys.map(({ eye, target, fov = 40 }) => [...eye, ...target, fov]);
  // The speed at each stop, in units per second. Zero at both ends.
  const speeds = values.map((_, i) => {
    const before = values[i - 1];
    const after = values[i + 1];
    if (!before || !after) return values[i]!.map(() => 0);
    return after.map((value, v) => (value - before[v]!) / (keys[i + 1]!.at - keys[i - 1]!.at));
  });
  return {
    seconds: last.at,
    frame(pose, seconds) {
      const t = MathUtils.clamp(seconds, keys[0]!.at, last.at);
      const next = Math.max(1, keys.findIndex((key) => key.at >= t));
      const from = keys[next - 1]!.at;
      const span = keys[next]!.at - from;
      const u = (t - from) / span;
      const value = values[next]!.map((b, v) => {
        const a = values[next - 1]![v]!;
        const va = speeds[next - 1]![v]! * span;
        const vb = speeds[next]![v]! * span;
        return a + u * va + u * u * (3 * (b - a) - 2 * va - vb) + u * u * u * (2 * (a - b) + va + vb);
      });
      pose.eye.fromArray(value, 0);
      pose.target.fromArray(value, 3);
      pose.fov = value[6]!;
      pose.shift.x = pose.shift.y = 0;
    },
  };
}

/** The camera leaves the window straight ahead for this many metres before it turns away. */
const STRAIGHT = 3;

/**
 * Between the seat in the carriage and any place in front of the works, through the window
 * at the camera's back. `out` false plays it the other way. Distance grows by an equal factor in
 * equal times, which looks like one steady pull and never like a jump at the end.
 */
export function throughWindow(works: Works, seat: Readonly<CameraPose>, outside: Readonly<CameraPose>, seconds: number, out: boolean): Shot {
  const inside = copyPose(createPose(), seat);
  const free = copyPose(createPose(), outside);
  // Measured from a point ahead of the seat, on the land, so that the first metre is gentle.
  const origin = new Vector3(inside.eye.x, inside.eye.y, 0);
  const from = inside.eye.distanceTo(origin);
  const to = free.eye.distanceTo(origin);
  const wall = works.carriage.max.z;
  const heading = new Vector3().subVectors(free.eye, origin).normalize();
  const ahead = new Vector3(0, 0, 1);
  const way = new Vector3();
  return {
    seconds,
    frame(pose, at) {
      const share = smooth((out ? at : seconds - at) / seconds);
      const distance = from * Math.pow(to / from, share);
      const left = MathUtils.clamp((distance - from) / (to - from), 0, 1);
      const turned = smooth((distance - wall - STRAIGHT) / Math.max(1, to - wall - STRAIGHT));
      way.lerpVectors(ahead, heading, turned).normalize();
      pose.eye.copy(origin).addScaledVector(way, distance);
      pose.target.lerpVectors(inside.target, free.target, turned);
      // Once through the window the lens can lengthen, which draws the shed together.
      pose.fov = inside.fov + (free.fov - inside.fov) * smooth(left * 2.5);
      pose.shift.x = free.shift.x * turned;
      pose.shift.y = free.shift.y * turned;
      if (pose.eye.z > wall + STRAIGHT) keepClear(works, pose.eye);
    },
  };
}

/** Half the width and height of the hole in the carriage wall, for tests and guides. */
export const WINDOW_REACH = { x: CARRIAGE.window.width / 2, y: CARRIAGE.window.tall / 2 };
