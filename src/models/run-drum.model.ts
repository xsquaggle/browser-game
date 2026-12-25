/**
 * Takes the power for one run's line shaft from the strip: a drum whose pads fit between the slats, a disc on the
 * same axle with a ring of 9 pegs and one of 18, and a small gear that slides along the shaft from ring to ring.
 *
 * The origin is where the drum's axle crosses the middle of the strip. x is the way that the strip goes.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { TEETH } from '../techart/gearing.ts';
import { around, block, ink, join, plate, turned } from './kit.ts';
import { arc } from './parts/ironwork.ts';
import { LINE } from './parts/drive-measures.ts';
import { holes, shapeOf } from './parts/gears.ts';
import type { BuildModel } from './types.ts';

const { drum: { radius, z, disc, rings }, slider } = LINE;
const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

function drum(): BufferGeometry {
  const flat = 0.72;
  return join(
    ink(along(turned([[0, -0.12], [radius - 0.12, -0.12], [radius - 0.12, 0.12], [0, 0.12]], 24)).translate(0, 0, z), 'plum'),
    ...around(TEETH.pads, () => block(0.2, 0.14, 0.2, { bevel: 0.03, taper: [0.7, 1] }).translate(0, radius - 0.13, z), 'z').map((pad) => ink(pad, 'brass')),
    ink(along(turned([[0.09, z], [0.09, disc]], 10)), 'navy'),
    ink(plate(shapeOf(arc(0, 0, flat, 0, 360, 40).slice(0, -1)), 0.12, { bevel: 0.03, holes: holes(3, 0.44, 0.1, 0, 12) }).translate(0, 0, disc), 'vermilion', { tone: 0.05 }),
    ...rings.flatMap((ring, i) => {
      const count = TEETH.rings[i]!;
      return Array.from({ length: count }, (_, k) => {
        const angle = ((k + 0.5) / count) * Math.PI * 2;
        return ink(along(turned([[0.034, 0], [0.034, 0.22], [0, 0.24]], 6)).translate(Math.cos(angle) * ring, Math.sin(angle) * ring, disc + 0.05), 'brass', { tone: 0.15 });
      });
    }),
    ink(along(turned([[0.12, 0], [0.12, 0.1], [0, 0.12]], 14)).translate(0, 0, disc + 0.05), 'brass'),
  );
}

function sliding(): BufferGeometry {
  const { radius: pitch } = slider;
  return join(
    ink(turned([[0, -0.07], [pitch - 0.07, -0.07], [pitch - 0.07, 0.07], [0, 0.07]], 18).rotateZ(-Math.PI / 2), 'brass'),
    ...around(TEETH.slider, () => block(0.13, 0.13, 0.085, { bevel: 0.02, taper: [1, 0.6] }).translate(0, pitch - 0.08, 0).rotateX(-Math.PI / 2), 'x').map((tooth) => ink(tooth, 'brass', { tone: 0.12 })),
    // The groove in which the fork that moves it runs.
    ink(turned([[0.15, 0.07], [0.15, 0.13], [0.12, 0.13], [0.12, 0.2], [0.15, 0.2], [0.15, 0.26], [0, 0.26]], 14).rotateZ(-Math.PI / 2), 'brass'),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'drum', material: 'solid', castsShadow: false, geometry: drum() },
    { name: 'slider', material: 'solid', castsShadow: false, position: new Vector3(rings[0], 0, LINE.z), geometry: sliding() },
  ],
});

export default build;
