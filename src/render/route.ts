/** Where things are on a strip's path, for whatever is placed by our own code and not by a shader. */
import { Matrix4 } from 'three';
import { pathPoints } from '../sim/index.ts';
import type { DeepReadonly, PathPoint, StripPath } from '../sim/index.ts';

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
  const points = pointsOf(path);
  const cell = Math.max(0, Math.min(points.length - 2, Math.floor(place)));
  const from = points[cell]!, to = points[cell + 1]!;
  const t = Math.max(0, Math.min(1, place - cell));
  const mix = (a: number, b: number) => a + (b - a) * t;
  const angle = Math.atan2(mix(Math.sin(from.angle), Math.sin(to.angle)), mix(Math.cos(from.angle), Math.cos(to.angle)));
  return out.makeRotationZ(angle).setPosition(mix(from.x, to.x), mix(from.y, to.y), path.z);
}
