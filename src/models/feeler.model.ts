/**
 * Feeler, a fitting: a brass roller across the whole strip that rides on the land that comes in, and a signal
 * that lets the machine strike or stops it.
 *
 * What the silhouette says: a railway signal at the entrance of the bay. The roller climbs over hills and
 * trees between two masts. The arm drops when the next cell is one that the machine may work on.
 * What it feels for is on the square clock under the arm, which turns one of its four faces to the front.
 */
import { Path, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FEELER } from '../techart/animations/feeler.animation.ts';
import { block, crease, curve, ink, join, plate, turned } from './kit.ts';
import { FACE, nutsAt, smallBox } from './parts/fitting-parts.ts';
import type { BuildModel } from './types.ts';

/** The masts stand in front of the sills. The front one carries the signal. */
const MAST = { x: -1.56, z: 4.14, foot: 0.12, top: 3.93, back: 2.55 };
/** The roller runs a little ahead of them, clear of every frame. */
const ROLLER_X = FEELER.x;
const { rest: REST, radius: RADIUS } = FEELER;

function masts(): BufferGeometry {
  // The bracket sits on the sill beside the corner that belongs to the gearbox, and carries the mast over it.
  const bracket = [[-0.5, -0.56], [-0.5, -0.24], [-0.96, 0.02], [-1.26, 0.7], [-1.56, 0.9], [-1.56, 0.34], [-1.24, 0.04], [-1.24, -0.56]] as const;
  const against = (side: 1 | -1) => ink(plate(bracket, FACE.thick, { bevel: side > 0 ? 0.035 : 0 }).translate(0, 0, side * (FACE.z + FACE.thick / 2)), 'bottle');
  return join(
    ink(block(0.18, MAST.top - MAST.foot, 0.28, { bevel: 0.04 }).translate(MAST.x, MAST.foot, MAST.z - 0.04), 'bottle', { tone: 0.12 }),
    ink(smallBox(0.18, MAST.back - MAST.foot, 0.28).translate(MAST.x, (MAST.back + MAST.foot) / 2, 0.04 - MAST.z), 'bottle', { tone: 0.12 }),
    against(1),
    against(-1),
    // The finial that every signal has.
    ink(turned([[0.1, 0], [0.16, 0.1], [0, 0.34]], 8).translate(MAST.x, MAST.top, MAST.z), 'brass', { tone: 0.12 }),
  );
}

/** What rides on the land: a brass roller with two red bands, and a red shoe that slides on each mast. */
function roller(): BufferGeometry {
  const reach = 2.88;
  const bands = [-reach, -1.72, -1.4, 1.4, 1.72, reach];
  const shoe = [[-0.07, -0.24], [0.46, -0.3], [0.56, -0.12], [0.56, 0.24], [0.42, 0.32], [-0.07, 0.2]] as const;
  // In front of the bracket, which the mast stands before.
  const z = FACE.z + FACE.thick + 0.18;
  return join(
    ...bands.slice(1).map((to, i) => ink(turned([[RADIUS, bands[i]!], [RADIUS, to]], 8).rotateX(Math.PI / 2), i % 2 === 0 ? 'brass' : 'vermilion')),
    ...[-1, 1].map((side) => ink(turned([[RADIUS, 0], [0, 0.02]], 8).rotateX((side * Math.PI) / 2).translate(0, 0, side * reach), 'brass')),
    ink(turned([[0.06, -MAST.z], [0.06, MAST.z]], 6).rotateX(Math.PI / 2), 'vermilion', { tone: -0.2 }),
    ink(plate(shoe, 0.34, { bevel: 0.05 }).translate(0, 0, z), 'vermilion'),
    ink(smallBox(0.63, 0.52, 0.34).translate(0.245, 0, -z), 'vermilion'),
  );
}

/** The arm points across the machine: level for wait, down for go. */
const arm = (): BufferGeometry => join(
  ink(plate([[-0.22, -0.13], [0.4, -0.19], [0.4, 0.19], [-0.22, 0.13]], 0.09, { bevel: 0.02 }), 'vermilion'),
  ink(plate([[0.4, -0.19], [0.5, -0.2], [0.65, 0], [0.5, 0.2], [0.4, 0.19]], 0.09, { bevel: 0 }), 'signal'),
  ink(turned([[0.13, 0], [0.13, 0.08], [0, 0.12]], 6).rotateX(Math.PI / 2), 'brass'),
);

/** Half its width, and how high it is. */
const CLOCK = { half: 0.27, high: 0.52 };
type Outline = (readonly [number, number])[];
const GROUND = -0.21;
const fir = (size: number): Outline => ([[0, 0.42], [0.2, 0.06], [0.06, 0.06], [0.06, 0], [-0.06, 0], [-0.06, 0.06], [-0.2, 0.06]] as const).map(([x, y]) => [x * size, y * size]);
const above = (y: number, outline: Outline): Outline => outline.map(([x, up]) => [x, y + up]);

/** The four faces of the clock, in the order of FEELS: nothing stands there, something does, a hill, flat ground. */
function clock(): BufferGeometry {
  const { half, high } = CLOCK;
  const line: Outline = [[-0.22, GROUND], [0.22, GROUND], [0.22, GROUND + 0.06], [-0.22, GROUND + 0.06]];
  const hill: Outline = [[-0.24, GROUND], [0.24, GROUND], ...curve([[0.22, GROUND + 0.05], [0.13, 0.05], [0, 0.17], [-0.13, 0.05], [-0.22, GROUND + 0.05]], 2)];
  const flat: Outline = [[-0.22, -0.07], [0.22, -0.07], [0.22, 0.05], [-0.22, 0.05]];
  // A tree that is not there: only its outline.
  const missing = new Shape(above(GROUND + 0.05, fir(1)).map(([x, y]) => new Vector2(x, y)));
  missing.holes.push(new Path(([[0, 0.3], [-0.11, 0.1], [0.11, 0.1]] as const).map(([x, y]) => new Vector2(x, y + GROUND + 0.05))));
  const face = (turn: number, ...shapes: (Shape | Outline)[]) => shapes.map((shape) => {
    const drawn = shape instanceof Shape ? shape : new Shape(shape.map(([x, y]) => new Vector2(x, y)));
    return ink(crease(new ShapeGeometry(drawn)).translate(0, 0, half + 0.012).rotateY((-turn * Math.PI) / 2), 'signal');
  });
  const rim = (y: number) => ink(smallBox(half * 2 + 0.08, 0.08, half * 2 + 0.08).translate(0, y, 0), 'vermilion');
  return join(
    ink(smallBox(half * 2, high, half * 2, true), 'navy'),
    rim(-high / 2),
    rim(high / 2),
    ...face(0, line, missing), ...face(1, line, above(GROUND + 0.05, fir(1))), ...face(2, hill), ...face(3, flat),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  firstLook: { turn: 0 },
  parts: [
    { name: 'masts', material: 'solid', castsShadow: false, geometry: masts() },
    { name: 'roller', material: 'solid', position: new Vector3(ROLLER_X, REST, 0), geometry: roller() },
    { name: 'arm', material: 'solid', castsShadow: false, position: new Vector3(MAST.x, 3.72, MAST.z + 0.15), geometry: arm() },
    { name: 'clock', material: 'solid', castsShadow: false, position: new Vector3(MAST.x, 2.78, MAST.z), geometry: clock() },
    ...nutsAt(FACE, [-1.02, -0.38], [-0.68, -0.38]),
  ],
});

export default build;
