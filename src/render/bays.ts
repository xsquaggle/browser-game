import { Matrix4, Plane, Ray, Vector3 } from 'three';
import { BAY, MACHINE_SPACE } from '../models/measures.ts';
import { CELL_LENGTH, bayPlace } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip, StripPath } from '../sim/index.ts';
import { pointsOf } from './route.ts';

/** A place for one machine, as the simulation names it, and where that is. */
export interface Bay {
  strip: string;
  run: string;
  bay: number;
  /** In cells from the start of the strip. */
  place: number;
  /** Puts a machine model here. The land is on its +Y side, whichever way up the run is. */
  matrix: Matrix4;
  inverse: Matrix4;
  hanging: boolean;
}

const known = new WeakMap<object, readonly Bay[]>();

/** Every bay on a strip, in the order the land passes them. Worked out once per path. */
export function baysOf(strip: DeepReadonly<Strip>): readonly Bay[] {
  let bays = known.get(strip.path);
  if (!bays) {
    bays = layOut(strip.id, strip.path);
    known.set(strip.path, bays);
  }
  return bays;
}

export function findBay(state: ReadonlyState, at: { strip: string; run: string; bay: number }): Bay | null {
  const strip = state.strips.find((s) => s.id === at.strip);
  return (strip && baysOf(strip).find((bay) => bay.run === at.run && bay.bay === at.bay)) ?? null;
}

function layOut(strip: string, path: DeepReadonly<StripPath>): Bay[] {
  const points = pointsOf(path);
  const bays: Bay[] = [];
  for (const piece of path.pieces) {
    if (piece.kind !== 'run') continue;
    for (let bay = 0; bay < piece.sections; bay++) {
      const place = bayPlace(path, piece.id, bay);
      if (place === null) continue;
      // A machine stands over the middle of the cell that it acts on.
      const { x, y, angle } = points[place]!;
      const half = CELL_LENGTH / 2;
      const matrix = new Matrix4()
        .makeRotationZ(angle)
        .setPosition(x + Math.cos(angle) * half, y + Math.sin(angle) * half, path.z);
      const hanging = Math.cos(angle) < 0;
      bays.push({ strip, run: piece.id, bay, place, matrix, inverse: matrix.clone().invert(), hanging });
    }
  }
  return bays;
}

const local = new Ray();
const hit = new Vector3();
const surface = new Plane(new Vector3(0, 1, 0), 0);
const upright = new Plane(new Vector3(0, 0, 1), 0);

/**
 * The bay that a ray points at, or null. Pointing at the land counts first. Otherwise the ray is
 * taken to aim at the space over a bay, and the run whose land is closest wins.
 */
export function bayUnder(state: ReadonlyState, ray: Ray): Bay | null {
  let best: Bay | null = null;
  let least = Infinity;
  for (const strip of state.strips) {
    for (const bay of baysOf(strip)) {
      const score = aim(ray, bay);
      if (score < least) {
        least = score;
        best = bay;
      }
    }
  }
  return best;
}

/** How far a ray is from pointing at the land of a bay. Infinity if it misses the bay. */
function aim(ray: Ray, { inverse }: Bay): number {
  local.copy(ray).applyMatrix4(inverse);
  const half = BAY / 2;
  if (local.direction.y < 0 && local.intersectPlane(surface, hit) && Math.abs(hit.x) <= half && Math.abs(hit.z) <= MACHINE_SPACE.z) {
    // The nearest of several runs one behind the other. Always better than the space over one.
    return hit.distanceTo(local.origin) * 1e-6;
  }
  if (!local.intersectPlane(upright, hit) || Math.abs(hit.x) > half) return Infinity;
  if (hit.y < MACHINE_SPACE.bottom || hit.y > MACHINE_SPACE.top) return Infinity;
  return 1 + Math.abs(hit.y) + hit.distanceTo(local.origin) * 1e-3;
}
