/**
 * Mallet, a fitting: a mallet as tall as a table, hinged to the front sill, that knocks on an anvil there.
 *
 * What the silhouette says: a big hammer, cocked and ready. Right after the machine has set
 * something down it falls over and hits the bed, and what stands on the land sits firm.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { HAMMER } from '../techart/animations/mallet.animation.ts';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { FACE, nutsAt } from './parts/fitting-parts.ts';
import type { BuildModel } from './types.ts';

/** The hinge, at the right end of the sill. */
const HINGE = new Vector3(1.6, 0.2, 4.17);
/** Where the head comes down. */
const ANVIL = HINGE.x - HAMMER.reach;

/** A plate along the sill that rises to the hinge, with the anvil on its other end. */
function bed(): BufferGeometry {
  const { x, y } = HINGE;
  const outline = [[1.93, -0.56], [1.93, y - 0.1], ...curve([[x + 0.28, y + 0.1], [x, y + 0.26], [x - 0.28, y + 0.1]], 2), [1.08, -0.18], [ANVIL - 0.38, -0.18], [ANVIL - 0.38, -0.56]] as [number, number][];
  return join(
    ink(plate(outline, FACE.thick, { bevel: 0.035 }).translate(0, 0, FACE.z + FACE.thick / 2), 'bottle', { tone: 0.12 }),
    ink(block(0.66, 0.3, 0.44, { bevel: 0.05, taper: 0.84 }).translate(ANVIL, -0.4, HINGE.z), 'brass'),
  );
}

/** Standing upright, with the striking face to the left. */
function hammer(): BufferGeometry {
  const { reach, long, thick } = HAMMER;
  const r = thick / 2;
  const half = long / 2;
  const barrel = [[0, -half], [r * 0.84, -half], [r, -half * 0.45], [r, half * 0.45], [r * 0.84, half], [0, half]] as const;
  const band = [[r * 0.9, -0.09], [r + 0.045, -0.07], [r + 0.02, 0.07], [r * 0.85, 0.09]] as const;
  const across = (geometry: BufferGeometry, side: 1 | -1) => geometry.rotateZ((-side * Math.PI) / 2);
  return join(
    ink(across(turned(barrel, 12), 1).translate(0, reach, 0), 'brass'),
    ...([-1, 1] as const).map((side) => ink(across(turned(band, 12), side).translate(side * half * 0.62, reach, 0), 'vermilion')),
    ink(block(0.18, reach + r + 0.13, 0.18, { bevel: 0.045 }), 'vermilion'),
    ink(turned([[0.23, -0.13], [0.23, 0.11], [0.15, 0.18], [0, 0.18]], 10).rotateX(Math.PI / 2), 'vermilion', { tone: -0.15 }),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  // Where its head stands clear of the legs: beside the Planter's, and between those of the others.
  mounts: { planter: { lean: 0.1 }, shepherd: { lean: 0.78 }, 'village-press': { lean: 0.66 } },
  parts: [
    { name: 'bed', material: 'solid', castsShadow: false, geometry: bed() },
    { name: 'hammer', material: 'solid', position: HINGE, geometry: hammer() },
    ...nutsAt([ANVIL + 0.6, -0.37], [HINGE.x + 0.02, -0.37]),
  ],
});

export default build;
