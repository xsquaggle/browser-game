/** A skin pulled over a row of outlines, for shapes that no lathe or plate can make: cloth, roofs, coats. */
import { BufferAttribute, BufferGeometry } from 'three';
import { crease } from '../kit.ts';

type Point = readonly [x: number, y: number, z: number];

export interface LoftOptions {
  /** Joins the last point of each outline to the first. */
  closed?: boolean;
  /** Fills in the first and the last outline. They have to be roughly convex. */
  caps?: boolean;
  /** Turns the skin inside out. */
  flip?: boolean;
  /** Folds sharper than this many degrees stay crisp. */
  fold?: number;
}

/**
 * Every outline has the same number of points. With the outlines stacked upwards, points that run
 * counter-clockwise seen from above give a skin that faces outwards.
 */
export function loft(outlines: readonly (readonly Point[])[], options: LoftOptions = {}): BufferGeometry {
  const { closed = true, caps = closed, flip = false, fold = 40 } = options;
  const positions: number[] = [];
  const triangle = (a: Point, b: Point, c: Point) => {
    // Outlines may shrink to a point, which leaves triangles with no area.
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) return;
    positions.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c]));
  };
  const count = outlines[0]!.length;
  for (let row = 1; row < outlines.length; row++) {
    const [low, high] = [outlines[row - 1]!, outlines[row]!];
    for (let i = 0; i < (closed ? count : count - 1); i++) {
      const next = (i + 1) % count;
      triangle(low[i]!, low[next]!, high[next]!);
      triangle(low[i]!, high[next]!, high[i]!);
    }
  }
  if (caps) {
    for (const [outline, up] of [[outlines[0]!, false], [outlines[outlines.length - 1]!, true]] as const) {
      const middle = [0, 1, 2].map((axis) => outline.reduce((sum, point) => sum + point[axis]!, 0) / count) as [number, number, number];
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        if (up) triangle(middle, outline[i]!, outline[next]!);
        else triangle(middle, outline[next]!, outline[i]!);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return crease(geometry, (fold * Math.PI) / 180);
}

/** Points around an oval lying flat at height y, counter-clockwise seen from above. */
export function oval(y: number, x: number, z: number, count: number, middle: readonly [number, number] = [0, 0], power = 2): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const squared = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / power);
    return [middle[0] + squared(c) * x, y, middle[1] - squared(s) * z] as const;
  });
}
