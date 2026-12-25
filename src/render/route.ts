/** Where things are on a strip's path, for whatever is placed by our own code and not by a shader. */
import { Matrix4 } from 'three';
import { pathPoints } from '../sim/index.ts';
import type { DeepReadonly, PathPoint, StripPath } from '../sim/index.ts';

/**
 * Where a scene lays a strip instead of on its own path. The land keeps its order, and nothing of it
 * is changed. It has two ends, also if it was a loop, unless the scene has `closed` it.
 */
export interface Route {
  /** One for every cell, and enough to reach the strip's far end from `shift` on. A shape that changes is a new list. */
  points: readonly PathPoint[];
  /** The place on the strip's own path that has become its first end. */
  start: number;
  /** Cells from the first point to that end. Never below 0. */
  shift: number;
  /** The last point is the first one, and the land runs on over it. */
  closed?: boolean;
}

/** What each strip is laid on, by its number. Null or missing for its own path. */
export type Routes = readonly (Route | null)[];

/** Which point a place on the strip's own path has become. The strip has so many `cells`. */
export function pointOn({ start, shift }: Route, place: number, cells: number): number {
  return ((((place - start) % cells) + cells) % cells) + shift;
}

const known = new WeakMap<object, readonly PathPoint[]>();

/** pathPoints(), worked out once per path. */
export function pointsOf(path: DeepReadonly<StripPath>): readonly PathPoint[] {
  let points = known.get(path);
  if (!points) known.set(path, (points = pathPoints(path)));
  return points;
}

/**
 * The strip's surface at a place, which may have a fraction: x ahead, y away from the strip on
 * the side of the land, in the middle of its width. The same sum as in the shader.
 */
export function frameAt(path: DeepReadonly<StripPath>, place: number, out: Matrix4): Matrix4 {
  return frameOn(pointsOf(path), place, path.z, out);
}

/** The same for any list of points, `z` in front of the middle of the main strip. */
export function frameOn(points: readonly PathPoint[], place: number, z: number, out: Matrix4): Matrix4 {
  const cell = Math.max(0, Math.min(points.length - 2, Math.floor(place)));
  const from = points[cell]!, to = points[cell + 1]!;
  const t = Math.max(0, Math.min(1, place - cell));
  const mix = (a: number, b: number) => a + (b - a) * t;
  const angle = Math.atan2(mix(Math.sin(from.angle), Math.sin(to.angle)), mix(Math.cos(from.angle), Math.cos(to.angle)));
  return out.makeRotationZ(angle).setPosition(mix(from.x, to.x), mix(from.y, to.y), z);
}
