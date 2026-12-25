/**
 * Mallet, a fitting: a heavy mallet that hangs from the front sill like a pendulum, cocked, with an anvil in its way.
 *
 * What the silhouette says: a big hammer, about to swing. Right after the machine has set something down it
 * comes down and hits the anvil, which knocks on the bed, and what stands on the land sits firm.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { HAMMER } from '../techart/animations/mallet.animation.ts';
import { block, curve, ink, join, plate, turned } from './kit.ts';
import { FACE, nutsAt, smallBox } from './parts/fitting-parts.ts';
import type { BuildModel } from './types.ts';

/** The hinge, on the front sill. The line shaft passes in front of everything here, at z = 4.6. */
const HINGE = new Vector3(0.34, -0.4, 4.16);
/** The face of the anvil, which the head meets when it hangs straight down. */
const ANVIL = { x: HINGE.x - HAMMER.long / 2, y: HINGE.y - HAMMER.reach };
/** The pad on the anvil. */
const PAD = 0.1;

/** A plate along the sill, and a stout leg down to the anvil. */
function bed(): BufferGeometry {
  const { x, y } = ANVIL;
  const outline = [[0.78, -0.18], [-0.98, -0.18], [-0.98, -0.52], ...curve([[-0.86, -0.66], [x - 0.6, y + 0.4], [x - 0.6, y - 0.26]], 2), [x - 0.16, y - 0.26], ...curve([[x - 0.24, y + 0.36], [x - 0.12, -0.82], [0.16, -0.64], [0.78, -0.56]], 2)] as [number, number][];
  return join(
    ink(plate(outline, FACE.thick, { bevel: 0.035 }).translate(0, 0, FACE.z + FACE.thick / 2), 'bottle', { tone: 0.12 }),
    ink(block(0.46, 0.68, 0.44, { bevel: 0.07 }).translate(x - PAD - 0.23, y - 0.34, HINGE.z), 'bottle', { tone: 0.05 }),
    ink(turned([[0.23, 0], [0.23, PAD], [0, PAD]], 8).rotateZ(-Math.PI / 2).translate(x - PAD, y, HINGE.z), 'navy'),
  );
}

/** Hanging straight down, with the striking face to the left. */
function hammer(): BufferGeometry {
  const { reach, long, thick } = HAMMER;
  const r = thick / 2;
  const half = long / 2;
  // Comes out below the head.
  const shaft = reach + r + 0.13;
  const barrel = [[0, -half], [r * 0.84, -half], [r, -half * 0.45], [r, half * 0.45], [r * 0.84, half], [0, half]] as const;
  const band = [[r * 0.9, -0.09], [r + 0.045, -0.07], [r + 0.02, 0.07], [r * 0.85, 0.09]] as const;
  const across = (geometry: BufferGeometry, side: 1 | -1) => geometry.rotateZ((-side * Math.PI) / 2);
  return join(
    ink(across(turned(barrel, 12), 1).translate(0, -reach, 0), 'brass'),
    ...([-1, 1] as const).map((side) => ink(across(turned(band, 12), side).translate(side * half * 0.62, -reach, 0), 'vermilion')),
    ink(smallBox(0.18, shaft, 0.18).translate(0, -shaft / 2, 0), 'vermilion'),
    ink(turned([[0.23, -0.13], [0.23, 0.11], [0.15, 0.18], [0, 0.18]], 10).rotateX(Math.PI / 2), 'vermilion', { tone: -0.15 }),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  parts: [
    { name: 'bed', material: 'solid', castsShadow: false, geometry: bed() },
    { name: 'hammer', material: 'solid', position: HINGE, geometry: hammer() },
    ...nutsAt([-0.78, -0.36], [-0.3, -0.36]),
  ],
});

export default build;
