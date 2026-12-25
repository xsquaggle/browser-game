/**
 * The governor keeps the strip from running away: two brass balls that fly out as it gets faster. How fast is too fast
 * depends on the wheel that turns it. A bigger wheel turns slower, so the strip may go faster before the balls are up.
 */
import type { BufferGeometry } from 'three';
import { TURNS } from '../../techart/gearing.ts';
import { curve, ink, join, plate, turned } from '../kit.ts';
import type { FixtureModel } from '../types.ts';
import { GOVERNOR, LAY } from './drive-measures.ts';
import { BEVEL, bevelGear, gearPlate, holes, shaft, shapeOf, windows } from './gears.ts';
import { arc } from './ironwork.ts';

const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);
/** The bevel gears of the governor, against those of the shaft. */
export const BEVELS = 0.62;

/** One of its wheels. The origin is where its axle meets the governor's spindle. */
export function governorWheel(gearing: number): FixtureModel {
  const gear = GOVERNOR.wheel(gearing);
  const front = GOVERNOR.z - LAY.z;
  const open = gear.root - 0.2;
  const cut = gear.root > 0.7 ? windows(gear.root > 1 ? 5 : 3, 0.24, open, 0.1, 0.08) : gear.root > 0.45 ? holes(4, 0.34, 0.09) : [];
  return {
    class: 'fixture',
    parts: [{
      name: 'wheel', material: 'solid', castsShadow: false,
      geometry: join(
        ink(gearPlate(gear, 0.2, cut, 0.03).translate(0, 0, front), 'vermilion', { tone: 0.12 }),
        // One pale mark, so that the slowest turning shows.
        ink(plate(shapeOf(arc(gear.root - 0.12, 0, 0.055, 0, 360, 10).slice(0, -1)), 0.05, { bevel: 0.015 }).translate(0, 0, front + 0.11), 'brass'),
        ink(along(turned([[0.15, -0.14], [0.15, 0.2], [0.09, 0.28], [0, 0.28]], 16)).translate(0, 0, front), 'brass'),
        // It looks back at the spindle.
        ...bevelGear().map((piece) => piece.scale(BEVELS, BEVELS, BEVELS).rotateY(Math.PI)),
        ink(along(turned([[0.08, BEVEL.radius * BEVELS], [0.08, front]], 10)), 'navy'),
      ),
    }],
  };
}

/** Heights over the origin, which is where the spindle meets the axle of its wheel. */
export const SPINDLE = { height: 3.35, pivot: 3.05, aside: 0.16, arm: 1.55, ball: 0.33, ways: 0.62 } as const;

/** Everything on it is round, so that the plate between the two guides seems to stand still while the spindle turns. */
export function spindle(): BufferGeometry {
  const { height, pivot } = SPINDLE;
  return join(
    shaft(height - 0.2, 0.1, -TURNS.cross).rotateZ(Math.PI / 2).translate(0, 0.2, 0),
    ...bevelGear(true).map((piece) => piece.scale(BEVELS, BEVELS, BEVELS).rotateX(Math.PI / 2)),
    ink(turned([[0, 0.56], [0.5, 0.56], [0.54, 0.6], [0.54, 0.74], [0.5, 0.78], [0, 0.78]], 28), 'bottle', { tone: 0.2 }),
    ink(turned([[0.18, 0.78], [0.18, 0.92], [0.12, 0.98], [0, 0.98]], 18), 'brass'),
    ink(turned([[0, pivot - 0.14], [0.26, pivot - 0.12], [0.3, pivot], [0.26, pivot + 0.12], [0.13, pivot + 0.2], [0.13, height], [0.2, height + 0.08], [0.2, height + 0.2], [0.1, height + 0.34], [0, height + 0.38]], 22), 'brass', { tone: 0.1 }),
  );
}

/** One arm with its ball. The origin is its hinge, and it hangs. */
export function arm(): BufferGeometry {
  const { arm: long, ball } = SPINDLE;
  const round = curve([[0, -ball], [ball * 0.71, -ball * 0.71], [ball, 0], [ball * 0.71, ball * 0.71], [0, ball]], 4);
  return join(
    ink(turned([[0.05, -long + ball * 0.8], [0.065, -long * 0.5], [0.05, 0]], 8), 'vermilion', { tone: 0.15 }),
    ink(turned([[0.085, -0.07], [0.085, 0.07]], 10).rotateX(Math.PI / 2), 'brass'),
    ink(turned(round, 26).translate(0, -long, 0), 'brass', { tone: 0.14 }),
    ink(turned([[0, -ball - 0.08], [0.06, -ball - 0.06], [0.08, -ball + 0.04]], 12).translate(0, -long, 0), 'brass'),
  );
}
