/** Cutting flat faces in two, for a change of tone with a crisp edge. */
import type { Vector3 } from 'three';

/** The part of a face on one side of a plane: `side` 1 keeps what lies above `value` on the axis, -1 what lies below. */
export function cut(corners: readonly Vector3[], axis: 'x' | 'y' | 'z', value: number, side: 1 | -1): Vector3[] {
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    const [from, to] = [(a[axis] - value) * side, (b[axis] - value) * side];
    const kept = from >= 0 ? [a] : [];
    return from * to < 0 ? [...kept, a.clone().lerp(b, from / (from - to))] : kept;
  });
}

/** A face without dents as triangles, ready for a position attribute. */
export const fan = (corners: readonly Vector3[]): number[] =>
  corners.slice(2).flatMap((c, i) => [corners[0]!, corners[i + 1]!, c].flatMap((p) => p.toArray()));
