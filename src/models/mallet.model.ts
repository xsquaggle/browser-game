/**
 * Mallet, a fitting: a mallet as tall as a table, hinged to the front sill, that knocks on an anvil there.
 *
 * What the silhouette says: a big hammer. One cell after the machine has set something down, it falls
 * over and hits the bed under it, and what stands on the land hops and sits firm.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { HAMMER } from '../techart/animations/mallet.animation.ts';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const Z = 4.12;
/** The hinge, at the right end of the sill. */
const HINGE = new Vector3(1.62, 0.26, Z);
/** Where the head comes down. */
const ANVIL = HINGE.x - HAMMER.reach;

function bed(): BufferGeometry {
  const outline = [[1.92, -0.5], [1.92, 0.1], ...curve([[1.86, 0.34], [1.62, 0.48], [1.38, 0.34]], 2), [1.2, -0.12], [ANVIL + 0.4, -0.26], [ANVIL - 0.36, -0.26], [ANVIL - 0.36, -0.5]] as [number, number][];
  return join(
    ink(plate(outline, 0.16, { bevel: 0.035 }).translate(0, 0, Z - 0.21), 'bottle', { tone: 0.1 }),
    ink(block(0.62, 0.24, 0.46, { bevel: 0.05, taper: 0.86 }).translate(ANVIL, -0.42, Z), 'brass'),
  );
}

/** Standing upright, with the striking face to the left. */
function hammer(): BufferGeometry {
  const { reach, long, thick } = HAMMER;
  const r = thick / 2;
  const half = long / 2;
  const head = [[0, -half], [r * 0.86, -half], [r * 0.96, -half + 0.05], [r, -half * 0.5], [r, half * 0.5], [r * 0.96, half - 0.05], [r * 0.86, half], [0, half]] as const;
  const band = [[r - 0.03, -0.09], [r + 0.045, -0.07], [r + 0.045, 0.07], [r - 0.03, 0.09]] as const;
  return join(
    ink(turned(head, 14).rotateZ(Math.PI / 2).translate(0, reach, 0), 'brass'),
    ...[-1, 1].map((side) => ink(turned(band, 14).rotateZ(Math.PI / 2).translate(side * half * 0.56, reach, 0), 'vermilion')),
    ink(block(0.17, reach + r + 0.12, 0.17, { bevel: 0.04 }), 'vermilion'),
    ink(turned([[0.24, -0.14], [0.24, 0.1], [0.17, 0.17], [0, 0.17]], 12).rotateX(Math.PI / 2), 'vermilion'),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  parts: [
    { name: 'bed', material: 'solid', castsShadow: false, geometry: bed() },
    { name: 'hammer', material: 'solid', position: HINGE, geometry: hammer() },
  ],
});

export default build;
