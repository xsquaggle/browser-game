/**
 * Flywheel, a fitting: a heavy red wheel hung from the front sill, with three brass weights on its spokes.
 *
 * What the silhouette says: this machine has a wheel now, as a sewing machine has under its table. While the
 * machine rests, the wheel gathers speed and the weights slide out to its rim. Every stroke takes some of it.
 */
import { Euler, Matrix4, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { WHEEL } from '../techart/animations/flywheel.animation.ts';
import { around, ink, join, plate, rod, turned } from './kit.ts';
import { FACE, brassNut, nutsAt } from './parts/fitting-parts.ts';
import type { BuildModel } from './types.ts';

const { radius: R, spokes: SPOKES } = WHEEL;
/** The axle, under the right end of the sill. The rail is behind it and the line shaft passes in front, at z = 4.6. */
const HUB = new Vector3(0.94, -0.94, 4.2);
/** The nuts sit in the ears of the hanger, outside the rim. */
const EAR = { x: 0.86, y: -0.36 };

/** Turned half round about the middle of the sill, which puts the wheel on its other side. */
const OVER_THE_SILL = new Matrix4().makeRotationZ(Math.PI).setPosition(HUB.x * 2, -0.62, 0);

const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

/** A yoke: two ears on the sill, and a throat that runs down to the axle. */
function hanger(): BufferGeometry {
  const { x, y } = HUB;
  const side = [[EAR.x + 0.13, -0.2], [EAR.x + 0.13, EAR.y - 0.16], [0.5, -0.56], [0.24, y + 0.06], [0.13, y - 0.2]] as const;
  const outline = [...side.map(([dx, at]) => [x - dx, at] as const), ...[...side].reverse().map(([dx, at]) => [x + dx, at] as const)];
  return ink(plate(outline, FACE.thick, { bevel: 0.035 }).translate(0, 0, FACE.z + FACE.thick / 2), 'bottle', { tone: ({ y: at }) => 0.2 + at * 0.25 });
}

function wheel(): BufferGeometry {
  const rim = [[R - 0.2, -0.12], [R - 0.05, -0.14], [R, 0], [R - 0.05, 0.14], [R - 0.2, 0.12], [R - 0.2, -0.12]] as const;
  return join(
    ink(facing(turned(rim, 28)), 'vermilion'),
    ...around(SPOKES, () => ink(rod([[0, 0.1, 0], [0, R - 0.18, 0]], 0.055, { sides: 6 }), 'vermilion', { tone: -0.2 }), 'z'),
    ink(facing(turned([[0.16, -0.14], [0.16, 0.09], [0.09, 0.17], [0, 0.17]], 10)), 'vermilion', { tone: -0.1 }),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  // The Shaker's beaters are where the wheel is on all others.
  places: { shaker: OVER_THE_SILL },
  parts: [
    { name: 'hanger', material: 'solid', castsShadow: false, geometry: hanger() },
    { name: 'wheel', material: 'solid', position: HUB, geometry: wheel() },
    ...Array.from({ length: SPOKES }, (_, i) => ({
      name: `weight-${i}`,
      material: 'solid',
      parent: 'wheel',
      castsShadow: false,
      rotation: new Euler(0, 0, (i / SPOKES) * Math.PI * 2),
      geometry: brassNut(),
    } as const)),
    ...nutsAt([HUB.x - EAR.x, EAR.y], [HUB.x + EAR.x, EAR.y]),
  ],
});

export default build;
