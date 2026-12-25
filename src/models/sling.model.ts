/**
 * What a machine hangs in under the crane's hook: four ropes to a beam that keeps them apart, and
 * four straps that go down through the dust sheet. The beam is above the tallest machine and the
 * straps reach the lowest, so one sling fits all. Same origin as the machine it carries.
 */
import type { BufferGeometry } from 'three';
import { ink, join, rod, turned } from './kit.ts';
import { MACHINE_SPACE, RAIL } from './measures.ts';
import { CRANE } from './parts/crane-measures.ts';
import { span } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

const BEAM = MACHINE_SPACE.top + 0.45;
/** Where the straps hang: half the length of a crossbar. */
const APART = 0.92;
const STRAPS_END = 2.2;

function beam(): BufferGeometry[] {
  const pieces = [ink(span([-0.13, BEAM - 0.16, -RAIL.z], [0.13, BEAM + 0.16, RAIL.z]), 'vermilion', { tone: -0.1 })];
  for (const z of [-RAIL.z, RAIL.z]) {
    pieces.push(ink(span([-APART - 0.22, BEAM - 0.17, z - 0.16], [APART + 0.22, BEAM + 0.17, z + 0.16]), 'vermilion', { tone: 0.12 }));
    for (const x of [-APART, APART]) {
      pieces.push(
        ink(turned([[0, -0.3], [0.17, -0.3], [0.17, -0.16], [0.11, -0.12], [0.11, 0.3], [0, 0.34]], 10).translate(x, BEAM, z), 'brass', { tone: 0.12 }),
        ink(span([x - 0.1, STRAPS_END, z - 0.04], [x + 0.1, BEAM - 0.2, z + 0.04]), 'timber', { tone: 0.1 }),
        ink(rod([[0, CRANE.eye - 0.4, Math.sign(z) * 0.2], [x, BEAM + 0.3, z]], 0.07, { sides: 6 }), 'timber', { tone: 0.1 }),
      );
    }
  }
  return pieces;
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
  ],
});

export default build;
