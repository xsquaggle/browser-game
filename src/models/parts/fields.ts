/** The flat land between the hills: which field lies on which section, and the hedges between them. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { ink } from '../kit.ts';
import { CELL, STRIP_WIDTH } from '../measures.ts';
import type { Detail } from './relief.ts';

export interface Field {
  ink: InkName;
  /** Darker along the middle of every cell. */
  furrowed: boolean;
}

/** One to a section, in this order. Neighbours never share an ink, so the line between them shows. */
export const FIELDS: readonly Field[] = [
  { ink: 'meadow', furrowed: false },
  { ink: 'wheat', furrowed: true },
  { ink: 'lime', furrowed: false },
  { ink: 'meadow', furrowed: false },
  { ink: 'lime', furrowed: true },
];

/** Lines between fields run in a curve across the strip, never straight. Metres along the strip. */
export const fieldLine = (across: number): number => Math.sin(across * 0.45 + 0.4) * 0.75;

/** Half a ball as [out, up], from a little below the ground to the top. */
const RINGS = {
  near: [[1, -0.3], [0.95, 0.32], [0.62, 0.79], [0, 1]],
  large: [[1, -0.3], [0.98, 0.2], [0.8, 0.6], [0.45, 0.89], [0, 1]],
  far: [[1.05, -0.3], [0, 1.1]],
} as const;

const LONGER = 0.45;

/** Round bushes in a row along a line. No two are the same size, and some touch while others leave a gap. */
export function hedgeAlong(at: (t: number) => Vector3, { bushes, size, sides, tone = 0.1 }: { bushes: number; size: number; sides: number; tone?: number }, detail: Detail): BufferGeometry {
  const rings = RINGS[detail === 'near' && size > 0.15 ? 'large' : detail];
  if (detail === 'far') sides = 4;
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < bushes; i++) {
    const spot = at((i + 0.5 + 0.28 * Math.sin(i * 2.4)) / bushes);
    const along = at(Math.min(1, (i + 1) / bushes)).sub(at(i / bushes)).normalize();
    const wide = size * (1 + 0.32 * Math.sin(i * 1.9 + 0.7));
    const tall = wide * (0.95 + 0.2 * Math.sin(i * 3.1));
    const first = positions.length / 3;
    for (const [out, up] of rings) {
      for (let k = 0; k < (out ? sides : 1); k++) {
        const angle = (k / sides) * Math.PI * 2 + i;
        const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
        // Longer the way that the hedge runs.
        const longer = LONGER * (x * along.x + z * along.z);
        positions.push(spot.x + (x + along.x * longer) * wide, spot.y + up * tall, spot.z + (z + along.z * longer) * wide);
        normals.push(...new Vector3(x, Math.max(0, up), z).normalize().toArray());
      }
    }
    const top = first + (rings.length - 1) * sides;
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      for (let ring = first; ring < top; ring += sides) {
        const [a, b, c, d] = [ring + k, ring + next, ring + sides + k, ring + sides + next];
        if (ring + sides < top) index.push(a, c, b, b, c, d);
        else index.push(a, top, b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return ink(geometry, 'pine', { tone });
}

/** The hedge between two flat fields, from one edge of the strip to the other. */
export function hedgerow(detail: Detail): BufferGeometry {
  const half = STRIP_WIDTH / 2 - 0.15;
  return hedgeAlong((t) => {
    const across = (t * 2 - 1) * half;
    return new Vector3(fieldLine(across), 0, across);
  }, { bushes: 13, size: 0.21, sides: 14 }, detail);
}

/**
 * What one cell adds to the low hedge along the front of the mountain strip. It hangs over the edge,
 * so that a passenger sees no boards behind the fields. A step darker than other hedges, because it
 * is further away.
 */
export const verge = (): BufferGeometry =>
  hedgeAlong((t) => new Vector3((t - 0.5) * CELL, -0.16, 0.04 * Math.sin(t * 9)), { bushes: 2, size: 0.19, sides: 8, tone: -0.3 }, 'near');
