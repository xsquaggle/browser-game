/** The hills that the Crimper leaves. Three rows of round domes that overlap like waves. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ink } from '../kit.ts';
import { HILL } from '../measures.ts';

export interface HillShape {
  /** Half its length along the strip and half its width across, in metres. */
  length: number;
  width: number;
  height: number;
  /** How far the top is pushed over along the strip, so that no two sides are alike. */
  skew: number;
}

/**
 * Rows from the back to the front. Hills get lower toward the viewer, so a passenger
 * sees all three rows. `offset` staggers a row, in quarters of a crimper lobe.
 */
export const HILL_ROWS: readonly { across: number; offset: 0 | 2; shapes: readonly HillShape[] }[] = [
  { across: -1.65, offset: 0, shapes: [
    { length: 1.75, width: 1.5, height: HILL, skew: 0.2 },
    { length: 2.05, width: 1.5, height: HILL * 0.8, skew: -0.15 },
  ] },
  { across: 0.2, offset: 2, shapes: [
    { length: 1.85, width: 1.75, height: HILL * 0.7, skew: -0.12 },
    { length: 1.5, width: 1.6, height: HILL * 0.52, skew: 0.25 },
  ] },
  { across: 1.8, offset: 0, shapes: [
    { length: 1.9, width: 1.15, height: HILL * 0.4, skew: 0.15 },
    { length: 1.45, width: 1.1, height: HILL * 0.3, skew: -0.1 },
  ] },
];

/** Metres above flat ground at a spot measured from the hill's middle, or 0 beside it. */
export function hillHeight(shape: HillShape, x: number, z: number): number {
  const v = z / shape.width;
  let u = x / shape.length;
  // The skew depends on the height and the height on the skew. Two rounds settle it.
  for (let i = 0; i < 2; i++) u = (x - shape.skew * Math.max(0, 1 - u * u - v * v)) / shape.length;
  const inside = 1 - u * u - v * v;
  return inside > 0 ? shape.height * inside ** 1.12 : 0;
}

/** Laid out in rings, so that the edge is round however few triangles there are. */
const RINGS = [0, 0.3, 0.55, 0.76, 0.92, 1.03];
const SIDES = 20;

/**
 * One dome, sprayed darker toward its foot, where the next hill begins. Its two inks
 * are the livery: bare paper, or the two fields that meet on it.
 */
export function hillGeometry(shape: HillShape): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const e = 1e-3;
  const surface = (x: number, z: number) => hillHeight(shape, x, z);
  for (const ring of RINGS) {
    for (let side = 0; side < SIDES; side++) {
      const angle = (side / SIDES) * Math.PI * 2;
      const x = Math.cos(angle) * ring * shape.length + shape.skew * Math.max(0, 1 - ring * ring);
      const z = Math.sin(angle) * ring * shape.width;
      const y = surface(x, z);
      const normal = new Vector3(surface(x - e, z) - surface(x + e, z), 2 * e, surface(x, z - e) - surface(x, z + e)).normalize();
      // The outermost ring dips into the flat ground, which hides the join.
      positions.push(x, ring > 1 ? -0.06 : y, z);
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  for (let ring = 0; ring < RINGS.length - 1; ring++) {
    for (let side = 0; side < SIDES; side++) {
      const a = ring * SIDES + side;
      const b = ring * SIDES + ((side + 1) % SIDES);
      if (ring > 0) index.push(a, b, a + SIDES);
      index.push(b, b + SIDES, a + SIDES);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return ink(geometry, 'liveryA', {
    tone: (at) => -0.62 * (1 - Math.max(0, at.y) / shape.height) ** 1.7,
    to: 'liveryB',
    // The hedge line: a curve over the hill where one field stops.
    blend: (at) => (at.x * 0.8 + Math.sin(at.z * 1.3) * 0.5) * 3 + 0.5,
  });
}
