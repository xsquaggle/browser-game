/**
 * The flywheel at the free end of a line shaft. It faces the hall, so a pair of bevel gears takes it around the corner. Its
 * weights are a model of their own, `flywheel-weight`, and lie at the hub or on the rim.
 *
 * The origin is where its axle meets the shaft.
 */
import type { BufferGeometry } from 'three';
import { around, block, ink, join, turned } from './kit.ts';
import { FLYWHEEL, LINE } from './parts/drive-measures.ts';
import { bevelGear } from './parts/gears.ts';
import type { BuildModel } from './types.ts';

const { radius: R, rim, z, spokes } = FLYWHEEL;
const facing = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

function wheel(): BufferGeometry {
  const { scale } = LINE.foot;
  const inside = R - rim;
  return join(
    ...bevelGear({ half: true, small: true }).map((piece) => piece.scale(scale, scale, scale).rotateY(Math.PI)),
    ink(facing(turned([[0.075, 0.2], [0.075, z]], 10)), 'navy'),
    ink(facing(turned([[inside, -0.1], [R - 0.04, -0.12], [R, -0.08], [R, 0.08], [R - 0.04, 0.12], [inside, 0.1], [inside, -0.1]], 36)).translate(0, 0, z), 'plum', { tone: 0.8 }),
    // A dark plate, in plum so that nobody takes it for a peg drum, on which the brass is seen from anywhere, whatever is behind it. The weights run in its grooves.
    ink(facing(turned([[0, -0.05], [inside + 0.02, -0.05], [inside + 0.02, 0.05], [0, 0.05]], 36)).translate(0, 0, z), 'plum', { tone: -0.5 }),
    ...around(spokes, () => block(0.1, inside - 0.05, 0.06, { bevel: 0.015 }).translate(0, 0, z + 0.05), 'z').map((spoke) => ink(spoke, 'vermilion', { tone: -0.35 })),
    ink(facing(turned([[0.15, -0.16], [0.15, 0.13], [0.09, 0.22], [0, 0.22]], 14)).translate(0, 0, z), 'navy', { tone: 0.2 }),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'wheel', material: 'solid', castsShadow: false, geometry: wheel() }],
});

export default build;
