/**
 * Feeler, a fitting: a brass roller across the whole strip that rides on the land that comes in, and a signal
 * that tells the machine what it has found.
 *
 * What the silhouette says: a railway signal at the entrance of the bay. The roller climbs over hills and
 * trees on two masts, and when it finds what it looks for, the red arm drops and the machine may strike.
 * What it looks for is on the square clock under the arm, which turns one of its four faces to the front.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FEELER } from '../techart/animations/feeler.animation.ts';
import { block, crease, curve, ink, join, plate, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

/** The masts stand in front of the sills. The front one carries the signal. */
const MAST = { x: -1.72, front: 4.02, back: -4.02, top: 4.42 };
/** The roller runs a little ahead of them, clear of every frame. */
const ROLLER_X = -1.93;
const { rest: REST, radius: RADIUS } = FEELER;

function masts(): BufferGeometry {
  const mast = (z: number, top: number) => ink(block(0.17, top + 0.5, 0.17, { bevel: 0.035 }).translate(MAST.x, -0.5, z), 'bottle', { tone: 0.12 });
  return join(
    mast(MAST.front, MAST.top),
    mast(MAST.back, 2.9),
    ...[MAST.front, MAST.back].map((z) => ink(block(0.5, 0.26, 0.34, { bevel: 0.05 }).translate(MAST.x, -0.46, z - Math.sign(z) * 0.1), 'bottle')),
    ink(crease(new SphereGeometry(0.13, 8, 6), Math.PI).translate(MAST.x, MAST.top + 0.07, MAST.front), 'brass'),
  );
}

/** What rides on the land, at the height where it touches bare ground. */
function roller(): BufferGeometry {
  const reach = 2.86;
  const pieces = [
    ink(turned([[0, -reach], [RADIUS, -reach], [RADIUS, reach], [0, reach]], 12).rotateX(Math.PI / 2), 'brass'),
    ink(turned([[0.06, MAST.back], [0.06, MAST.front]], 6).rotateX(Math.PI / 2), 'vermilion'),
  ];
  for (const z of [MAST.front, MAST.back]) {
    pieces.push(ink(block(0.46, 0.5, 0.34, { bevel: 0.06 }).translate(MAST.x - ROLLER_X - 0.02, -0.25, z), 'vermilion'));
  }
  return join(...pieces);
}

/** The arm points across the machine: level for wait, down for go. */
const arm = (): BufferGeometry => join(
  ink(plate([[-0.2, -0.13], [0.78, -0.16], [0.94, 0], [0.78, 0.16], [-0.2, 0.13]], 0.09, { bevel: 0.02 }), 'vermilion'),
  ink(plate([[0.5, -0.12], [0.63, -0.125], [0.63, 0.125], [0.5, 0.12]], 0.13, { bevel: 0.01 }), 'signal'),
  ink(turned([[0.13, 0], [0.13, 0.08], [0.07, 0.13], [0, 0.13]], 10).rotateX(Math.PI / 2), 'brass'),
);

const CLOCK = 0.29;
/** The four faces of the clock: nothing stands there, something does, a hill, flat ground. */
function clock(): BufferGeometry {
  const fir = [[0, 0.17], [0.13, -0.04], [0.04, -0.04], [0.04, -0.1], [-0.04, -0.1], [-0.04, -0.04], [-0.13, -0.04]] as [number, number][];
  const ground = [[-0.2, -0.16], [0.2, -0.16], [0.2, -0.1], [-0.2, -0.1]] as [number, number][];
  const hill = [...curve([[-0.2, -0.12], [-0.12, 0.05], [0, 0.13], [0.12, 0.05], [0.2, -0.12]], 2), [0.2, -0.16], [-0.2, -0.16]] as [number, number][];
  const sign = (turn: number, ...outlines: [number, number][][]) => outlines.map((outline) =>
    ink(plate([...outline].reverse(), 0.05, { bevel: 0 }).translate(0, 0, CLOCK + 0.005).rotateY((-turn * Math.PI) / 2), 'signal'));
  return join(
    ink(block(CLOCK * 2, 0.56, CLOCK * 2, { bevel: 0.03 }).translate(0, -0.28, 0), 'navy'),
    ...[-0.31, 0.25].map((y) => ink(block(CLOCK * 2 + 0.09, 0.07, CLOCK * 2 + 0.09, { bevel: 0.02 }).translate(0, y, 0), 'vermilion')),
    ...sign(0, ground), ...sign(1, ground, fir), ...sign(2, hill), ...sign(3, ground),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  parts: [
    { name: 'masts', material: 'solid', castsShadow: false, geometry: masts() },
    { name: 'roller', material: 'solid', position: new Vector3(ROLLER_X, REST, 0), geometry: roller() },
    { name: 'arm', material: 'solid', castsShadow: false, position: new Vector3(MAST.x, 4.12, MAST.front + 0.16), geometry: arm() },
    { name: 'clock', material: 'solid', castsShadow: false, position: new Vector3(MAST.x + 0.04, 3.3, MAST.front), geometry: clock() },
  ],
});

export default build;
