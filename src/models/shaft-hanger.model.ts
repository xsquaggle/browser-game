/**
 * Holds the line shaft at the start of every bay, with the box into which the upright at a machine's foot goes.
 *
 * The origin is the start of a bay on the strip's surface, in the middle of it.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate, turned } from './kit.ts';
import { arc } from './parts/ironwork.ts';
import { LINE } from './parts/drive-measures.ts';
import type { BuildModel } from './types.ts';

function hanger(): BufferGeometry {
  const { y, z, foot } = LINE;
  // Seen from the side: from the rail down and forward, around the shaft.
  const arm: [number, number][] = [[-3.84, -0.6], [-3.84, -1.02], [-z + 0.3, y - 0.16], ...arc(-z, y, 0.2, 220, 410, 10), [-4.2, -0.6]];
  return join(
    ink(plate(arm, 0.16, { bevel: 0.03 }).rotateY(Math.PI / 2), 'bottle', { tone: 0.12 }),
    ink(turned([[0.145, -0.12], [0.145, 0.12]], 14).rotateZ(Math.PI / 2).translate(0, y, z), 'brass'),
    ink(block(0.5, 0.34, z - 3.86 + 0.24, { bevel: 0.06 }).translate(foot.x, foot.top, (z + 3.86 + 0.24) / 2), 'bottle', { tone: 0.16 }),
    ink(turned([[0.13, 0], [0.13, 0.06]], 12).translate(foot.x, foot.top - 0.06, z), 'brass'),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{ name: 'hanger', material: 'solid', castsShadow: false, geometry: hanger() }],
});

export default build;
