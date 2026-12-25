/**
 * Flywheel, a fitting: a heavy red wheel hung from the front sill, with three brass weights on its spokes.
 *
 * What the silhouette says: this machine has a wheel now, as a sewing machine has under its table. While the
 * machine rests, the wheel gathers speed and the weights slide out to its rim. Every stroke takes some of it.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { WHEEL } from '../techart/animations/flywheel.animation.ts';
import { around, block, crease, curve, ink, join, plate, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const { radius: R, spokes: SPOKES } = WHEEL;
/** The axle, under the left end of the sill and clear of the rail that the machine stands on. */
const HUB = new Vector3(-1.08, -0.72, 4.2);
/** The hanger, between the rail and the wheel. */
const PLATE = { z: 3.95, thick: 0.13 };

const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

function hanger(): BufferGeometry {
  const { x, y } = HUB;
  const outline = [[x - 0.62, -0.2], [x + 0.62, -0.2], ...curve([[x + 0.5, -0.42], [x + 0.26, y], [x, y - 0.25], [x - 0.26, y], [x - 0.5, -0.42]], 2)] as [number, number][];
  return join(
    ink(plate(outline.reverse(), PLATE.thick, { bevel: 0.035 }).translate(0, 0, PLATE.z), 'bottle', { tone: 0.12 }),
    ink(block(1.16, 0.2, 0.3, { bevel: 0.04 }).translate(x, -0.42, 3.78), 'bottle'),
  );
}

function wheel(): BufferGeometry {
  const rim = [[R - 0.19, -0.12], [R - 0.03, -0.14], [R, -0.1], [R, 0.1], [R - 0.03, 0.14], [R - 0.19, 0.12], [R - 0.19, -0.12]] as const;
  return join(
    ink(facing(turned(rim, 28)), 'vermilion'),
    ...around(SPOKES, () => ink(block(0.11, R - 0.24, 0.1, { bevel: 0.02 }).translate(0, 0.12, -0.05), 'vermilion', { tone: -0.05 }), 'z'),
    ink(facing(turned([[0.2, -0.14], [0.2, 0.1], [0.12, 0.17], [0, 0.17]], 12)), 'brass'),
  );
}

const weight = (): BufferGeometry => ink(crease(new SphereGeometry(WHEEL.weight, 10, 6), Math.PI), 'brass', { tone: 0.1 });

const build: BuildModel = () => {
  const ball = weight();
  return {
    class: 'fitting',
    parts: [
      { name: 'hanger', material: 'solid', castsShadow: false, geometry: hanger() },
      { name: 'wheel', material: 'solid', position: HUB, geometry: wheel() },
      ...Array.from({ length: SPOKES }, (_, i) => ({
        name: `weight-${i}`, material: 'solid', parent: 'wheel', castsShadow: false, geometry: ball,
      } as const)),
    ],
  };
};

export default build;
