/**
 * The governor shows how fast the strip goes: two brass balls on a spindle that fly out and up. A wheel on the cross shaft
 * turns it, and every step of gearing puts a bigger wheel there. That one turns the governor faster, and lifts it as well.
 */
import type { BufferGeometry } from 'three';
import { TEETH, TURNS } from '../../techart/gearing.ts';
import { curve, ink, join, plate, turned } from '../kit.ts';
import type { FixtureModel } from '../types.ts';
import { AXLES, GOVERNOR } from './drive-measures.ts';
import { BEVEL, bevelGear, gearPlate, holes, shaft, shapeOf, windows } from './gears.ts';
import { arc } from './ironwork.ts';

const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);
/** The bevel gears of the governor, against those of the shaft. */
const BEVELS = 0.62;
const THICK = 0.22;

/** One of the wheels on the cross shaft. The origin is on that shaft, in the plane of the wheel. */
export function governorWheel(gearing: number): FixtureModel {
  const wheel = GOVERNOR.wheel(gearing);
  const { root } = wheel;
  const cut = root > 0.7 ? windows(root > 1 ? 5 : 4, 0.24, root - 0.2, 0.1, 0.08, Math.PI / 5) : root > 0.45 ? holes(4, 0.34, 0.09, Math.PI / 4) : [];
  return {
    class: 'fixture',
    parts: [{
      name: 'wheel', material: 'solid', castsShadow: false,
      geometry: join(
        ink(gearPlate(wheel, THICK, cut, 0.03), 'vermilion', { tone: 0.12 }),
        // One pale mark, so that the slowest turning shows.
        ink(plate(shapeOf(arc(root - 0.11, 0, 0.055, 0, 360, 10).slice(0, -1)), 0.05, { bevel: 0.015 }).translate(0, 0, THICK / 2 + 0.01), 'signal'),
        ink(along(turned([[0.17, -0.16], [0.17, 0.18], [0.1, 0.24], [0, 0.24]], 16)), 'brass'),
      ),
    }],
  };
}

/** The gear on the governor's own axle, and the bevel gear with which it turns the spindle behind it. */
export function gear(): BufferGeometry {
  const front = GOVERNOR.z - GOVERNOR.spindle;
  return join(
    ink(gearPlate({ ...GOVERNOR.gear(0), at: 0 }, THICK, [], 0.03).translate(0, 0, front), 'vermilion', { tone: 0.12 }),
    ink(along(turned([[0.15, -0.14], [0.15, 0.18], [0.09, 0.26], [0, 0.26]], 16)).translate(0, 0, front), 'brass'),
    ...bevelGear({ small: true }).map((piece) => piece.scale(BEVELS, BEVELS, BEVELS).rotateY(Math.PI)),
    ink(along(turned([[0.08, BEVEL.radius * BEVELS], [0.08, front]], 10)), 'navy'),
  );
}

/** Heights over the origin, which is where the spindle meets the axle of the gear. */
export const SPINDLE = { height: 3.6, pivot: 3.3, hinge: 0.2, arm: 1.08, ball: 0.29, plate: { y: 0.6, radius: 0.46 } } as const;

/** Everything on it is round, so that the plate between the two guides seems to stand still while the spindle turns. */
export function spindle(): BufferGeometry {
  const { height, pivot, plate: { y, radius } } = SPINDLE;
  return join(
    shaft(height - 0.2, 0.09, TURNS.cross).rotateZ(Math.PI / 2).translate(0, 0.2, 0),
    ...bevelGear({ half: true, small: true }).map((piece) => piece.scale(BEVELS, BEVELS, BEVELS).rotateX(Math.PI / 2)),
    ink(turned([[0, y - 0.1], [radius - 0.04, y - 0.1], [radius, y - 0.06], [radius, y + 0.06], [radius - 0.04, y + 0.1], [0, y + 0.1]], 28), 'bottle', { tone: 0.2 }),
    ink(turned([[0.2, y + 0.1], [0.2, y + 0.24], [0.13, y + 0.32], [0, y + 0.32]], 18), 'brass'),
    ink(turned([[0, pivot - 0.12], [0.21, pivot - 0.1], [0.25, pivot], [0.21, pivot + 0.1], [0.11, pivot + 0.18], [0.11, height], [0.17, height + 0.06], [0.17, height + 0.16], [0.14, height + 0.25], [0.07, height + 0.32], [0, height + 0.34]], 26), 'brass', { tone: 0.1 }),
  );
}

/** One arm with its ball. The origin is its hinge, and it hangs. */
export function arm(): BufferGeometry {
  const { arm: long, ball } = SPINDLE;
  const round = curve([[0, -ball], [ball * 0.71, -ball * 0.71], [ball, 0], [ball * 0.71, ball * 0.71], [0, ball]], 4);
  return join(
    ink(turned([[0.045, -long + ball * 0.8], [0.06, -long * 0.5], [0.045, 0]], 8), 'vermilion', { tone: 0.15 }),
    ink(turned([[0.075, -0.07], [0.075, 0.07]], 10).rotateX(Math.PI / 2), 'brass'),
    ink(turned(round, 26).translate(0, -long, 0), 'brass', { tone: 0.2 }),
  );
}

/** Two guides on a beam from the yard. The governor slides up between them when its wheel grows. */
export function stand(): BufferGeometry[] {
  const { x, spindle: z } = GOVERNOR;
  const low = AXLES.cross.y + 0.12, high = AXLES.cross.y + GOVERNOR.rise(TEETH.gearing.length - 1) + SPINDLE.plate.y + 0.2;
  const side = SPINDLE.plate.radius + 0.06;
  return [
    ...[-side, side].flatMap((at) => [
      ink(turned([[0.07, low], [0.07, high]], 10).translate(x + at, 0, z), 'bottle', { tone: 0.2 }),
      ink(turned([[0.07, high - 0.02], [0.11, high + 0.05], [0.07, high + 0.14], [0, high + 0.17]], 12).translate(x + at, 0, z), 'brass'),
    ]),
  ];
}
