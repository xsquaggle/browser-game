/**
 * One boiler of the steam organ. All six are alike, and a taller one only stands further out of its socket. The mouth has a
 * brass lip, and on top sits a lid that hops when there is hardly any steam left over.
 *
 * The origin is the middle of its top edge. It hangs down from there into its socket.
 */
import type { BufferGeometry } from 'three';
import { Vector3 } from 'three';
import { ink, join, plate, turned } from './kit.ts';
import { arc } from './parts/ironwork.ts';
import { ORGAN } from './parts/organ-measures.ts';
import type { BuildModel } from './types.ts';

const { radius: r, length } = ORGAN.pipe;

function body(): BufferGeometry {
  const strap = (y: number) => ink(turned([[r, y - 0.09], [r + 0.05, y - 0.07], [r + 0.05, y + 0.07], [r, y + 0.09]], 28), 'navy', { tone: 0.3 });
  return join(
    ink(turned([[r, -length], [r, -0.12], [r + 0.03, -0.1]], 28), 'dusk', { tone: ({ y }) => 0.25 + y * 0.03 }),
    ink(turned([[r - 0.02, -0.12], [r + 0.08, -0.1], [r + 0.08, 0], [r - 0.08, 0.02], [r - 0.1, -0.3], [0, -0.3]], 28), 'brass'),
    ...[-3.3, -6.6, -9.9].map(strap),
    // The mouth: a pale, bent lip over a dark slot.
    ink(plate([[-0.3, 0], [0.3, 0], ...arc(0, 0.62, 0.3, 0, 180, 10)], 0.14, { bevel: 0.03 }).translate(0, -2.5, r - 0.03), 'brass'),
    ink(plate([[-0.22, 0.05], [0.22, 0.05], [0.22, 0.24], [-0.22, 0.24]], 0.06, { bevel: 0.01 }).translate(0, -2.5, r + 0.04), 'navy'),
  );
}

function lid(): BufferGeometry {
  return join(
    ink(turned([[r - 0.12, -0.04], [r + 0.04, 0], [r + 0.04, 0.08], [r * 0.74, 0.24], [r * 0.3, 0.34], [0.1, 0.36], [0.09, 0.46], [0.15, 0.54], [0.09, 0.64], [0, 0.66]], 26).translate(0, 0, r), 'brass', { tone: 0.12 }),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'pipe', material: 'solid', castsShadow: false, geometry: body() },
    // It is hinged behind.
    { name: 'lid', material: 'solid', castsShadow: false, position: new Vector3(0, 0.02, -r), geometry: lid() },
  ],
});

export default build;
