/**
 * What a machine hangs in under the crane's hook: four ropes to a beam that keeps them apart, and
 * four straps with a shackle at the end, which go down through the dust sheet. The beam is above the
 * tallest machine, and its animation makes the straps as long as the machine needs. Same origin as
 * the machine it carries.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join, rod, turned } from './kit.ts';
import { RAIL } from './measures.ts';
import { CRANE, STRAPS } from './parts/crane-measures.ts';
import { span } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

const BEAM = STRAPS.top + 0.2;
const CORNERS = [-RAIL.z, RAIL.z].flatMap((z) => [-STRAPS.apart, STRAPS.apart].map((x) => ({ x, z })));

function beam(): BufferGeometry[] {
  const pieces = [ink(span([-0.13, BEAM - 0.16, -RAIL.z], [0.13, BEAM + 0.16, RAIL.z]), 'vermilion', { tone: -0.1 })];
  for (const z of [-RAIL.z, RAIL.z]) {
    pieces.push(ink(span([-STRAPS.apart - 0.22, BEAM - 0.17, z - 0.16], [STRAPS.apart + 0.22, BEAM + 0.17, z + 0.16]), 'vermilion', { tone: 0.12 }));
    for (const x of [-STRAPS.apart, STRAPS.apart]) {
      pieces.push(
        ink(turned([[0, -0.3], [0.17, -0.3], [0.17, -0.16], [0.11, -0.12], [0.11, 0.3], [0, 0.34]], 10).translate(x, BEAM, z), 'brass', { tone: 0.12 }),
        ink(rod([[0, CRANE.eye - 0.4, Math.sign(z) * 0.2], [x, BEAM + 0.3, z]], 0.07, { sides: 6 }), 'timber', { tone: 0.1 }),
      );
    }
  }
  return pieces;
}

/** An iron shoe that grips the machine's frame from above, with its bolt. The origin is where it sits. */
function shackle(x: number, z: number): BufferGeometry[] {
  return [
    ink(block(0.36, 0.34, 0.34, { bevel: 0.05 }).translate(x, -0.14, z), 'brass', { tone: 0.05 }),
    ink(block(0.26, 0.16, 0.16, { bevel: 0.03 }).translate(x, 0.18, z), 'brass', { tone: 0.2 }),
  ];
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'ropes',
      material: 'solid',
      geometry: join(
        // The ring in the hook.
        ink(turned([[0.2, -0.3], [0.3, -0.24], [0.3, 0.24], [0.2, 0.3], [0.13, 0.24], [0.13, -0.24], [0.2, -0.3]], 14).rotateX(Math.PI / 2).translate(0, CRANE.eye - 0.3, 0), 'brass', { tone: 0.12 }),
        ...beam(),
      ),
    },
    {
      // Hung from their upper end, so that they stretch downward.
      name: 'straps',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, STRAPS.top, 0),
      geometry: join(...CORNERS.map(({ x, z }) => ink(span([x - 0.1, STRAPS.loose - STRAPS.top, z - 0.04], [x + 0.1, 0, z + 0.04]), 'timber', { tone: 0.1 }))),
    },
    {
      name: 'shackles',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, STRAPS.loose, 0),
      geometry: join(...CORNERS.flatMap(({ x, z }) => shackle(x, z))),
    },
  ],
});

export default build;
