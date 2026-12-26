/** Places in the works that the interface ties its papers to, in metres. */
import { Matrix4, Vector3 } from 'three';
import { REGULATOR } from '../models/parts/train-parts.ts';
import { cellCount } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { crankAt } from '../techart/animations/train/regulator.animation.ts';
import { findBay } from './bays.ts';
import { regulatorAt } from './fixtures.ts';
import { travelOf } from './motion.ts';
import { frameAt } from './route.ts';
import type { Works } from './works.ts';

/** Over the middle of a hill, and over that of an empty bay. */
const HILL = 1.1;
const BAY = 1.5;

/** The land at a place on a strip, counted from its beginning. It may have a fraction, and runs on around a loop. */
export function landSpot(strip: DeepReadonly<Strip>, place: number): Vector3 | null {
  const cells = cellCount(strip);
  const at = strip.joined ? ((place % cells) + cells) % cells : place;
  if (at < 0 || at > cells) return null;
  return new Vector3(0, HILL, 0).applyMatrix4(frameAt(strip.path, at, new Matrix4()));
}

export function baySpot(state: ReadonlyState, where: { strip: string; run: string; bay: number }): Vector3 | null {
  const bay = findBay(state, where);
  return bay && new Vector3(0, BAY, 0).applyMatrix4(bay.matrix);
}

/** The knob of the crank, which goes round with the belt. Null once it has become the regulator. */
export function crankSpot(state: ReadonlyState, works: Works, alpha: number): Vector3 | null {
  const [strip] = state.strips;
  if (state.locomotive || !strip) return null;
  const { x, y, z, size } = regulatorAt(works, 0);
  const turned = crankAt(travelOf(strip, alpha));
  return new Vector3(x - Math.sin(turned) * REGULATOR.arm * size, y + Math.cos(turned) * REGULATOR.arm * size, z + 0.12 * size);
}
