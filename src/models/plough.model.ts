/**
 * Plough, a fitting for the Crimper: a brass snow plough that shoves whatever stands off the land, ahead of the roller.
 *
 * What the silhouette says: the blade of a locomotive, a beak at the entrance of the bay. Two wings sweep back from
 * a sharp prow. Two red arms hold it, and the ball on the lever of their shaft goes up when it is lifted.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { PLOUGH } from '../techart/animations/plough.animation.ts';
import { ink, join, plate, turned } from './kit.ts';
import { loft } from './parts/loft.ts';
import { FACE, nutsAt } from './parts/fitting-parts.ts';
import type { BuildModel } from './types.ts';

type Point = readonly [x: number, y: number, z: number];

const { shaft: SHAFT, held: HELD } = PLOUGH;
const NUTS = [[-1.06, -0.36], [-0.68, -0.36]] as const;

/** Half as wide as the blade, which ends between the land and the legs. */
const HALF = 2.84;
/** How far the wings sweep back, and how high the blade is at the prow and at their ends. */
const SWEEP = 0.95;
const HIGH = { prow: 1.66, end: 0.78 };
/** Where the outlines are taken, from the prow to the end of a wing. */
const STATIONS = [0, 0.1, 0.32, 0.64, 1];
/** The face from the cutting edge to the lip: how far back it lies, and how high. The lip curls over. */
const FACING = [[0, 0], [0.17, 0.11], [0.33, 0.33], [0.4, 0.58], [0.36, 0.83]] as const;
const LIP = [[0.36, 0.83], [0.24, 1], [0.33, 1.02], [0.44, 0.82]] as const;
const BACK = [[0.44, 0.82], [0.47, 0.56], [0.41, 0.27], [0.26, 0.05], [0, 0]] as const;

/** Where a wing stands along the strip: a sharp prow, and nearly straight across further out. */
const sweep = (s: number): number => PLOUGH.prow + SWEEP * s ** 0.5;

function wing(side: 1 | -1): BufferGeometry[] {
  const sheet = (outline: readonly (readonly [number, number])[]): Point[][] => STATIONS.map((s) => {
    const high = HIGH.prow + (HIGH.end - HIGH.prow) * s ** 0.8;
    return outline.map(([back, up]) => [sweep(s) + back * (1 - 0.25 * s) - HELD.x, up * high - HELD.y, s * HALF * side] as const);
  });
  const flip = side > 0;
  const open = { closed: false, flip };
  const end = [...FACING, ...LIP.slice(1), ...BACK.slice(1, -1)];
  const cap = sheet(end).at(-1)!;
  return [
    // Dark at the foot and light under the lip, which shows how hollow it is.
    ink(loft(sheet(FACING), open), 'brass', { tone: ({ y }) => (y + HELD.y) * 0.55 - 0.4 }),
    ink(loft(sheet(LIP), open), 'paper'),
    ink(loft(sheet(BACK), open), 'vermilion', { tone: -0.2 }),
    ink(loft([cap, cap.map(() => middleOf(cap))], { caps: false, flip }), 'vermilion', { tone: -0.1 }),
  ];
}

const middleOf = (points: readonly Point[]): Point =>
  [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis]!, 0) / points.length) as [number, number, number];

/** Both arms on their shaft, which also goes through the bracket in front. Turns around the shaft. */
function arms(): BufferGeometry {
  const [x, y] = [HELD.x - SHAFT.x, HELD.y - SHAFT.y];
  const long = Math.hypot(x, y);
  const angle = Math.atan2(y, x);
  const arm = [[-0.2, -0.12], [0, -0.2], [long, -0.13], [long + 0.12, 0], [long, 0.13], [0, 0.2], [-0.2, 0.12]] as const;
  const reach = HALF + 0.1;
  return join(
    ...[-1, 1].map((side) => ink(plate(arm, 0.14, { bevel: 0.03 }).rotateZ(angle).translate(0, 0, side * reach), 'vermilion')),
    ...[-1, 1].map((side) => ink(turned([[0.1, 0], [0.1, 1.24]], 8).rotateX((side * Math.PI) / 2).translate(0, 0, side * reach), 'vermilion', { tone: -0.2 })),
    // The lever that the player sees, before the leg. Red on the red crank it would be lost, so only its ball is.
    ink(plate([[-0.2, -0.14], [0, -0.22], [0.75, -0.12], [0.75, 0.12], [0, 0.22], [-0.2, 0.14]], 0.16, { bevel: 0.035 }).rotateZ(angle).translate(0, 0, 4.14), 'navy'),
    ink(turned([[0, -0.12], [0.24, -0.12], [0.24, 0.08], [0.16, 0.14], [0, 0.14]], 10).rotateX(Math.PI / 2).translate(Math.cos(angle) * 0.85, Math.sin(angle) * 0.85, 4.14), 'vermilion'),
  );
}

/** What carries the shaft, on the front of the sill and behind it. */
function brackets(): BufferGeometry {
  const { x, y } = SHAFT;
  const outline = [[-1.24, -0.56], [-0.5, -0.56], [-0.5, -0.24], [-0.74, 0.02], [x + 0.2, y], [x, y + 0.2], [x - 0.2, y], [-1.24, 0.02]] as const;
  return join(
    ink(plate(outline, FACE.thick, { bevel: 0.035 }).translate(0, 0, FACE.z + FACE.thick / 2), 'bottle', { tone: 0.12 }),
    ink(plate(outline, FACE.thick, { bevel: 0 }).translate(0, 0, -FACE.z - FACE.thick / 2), 'bottle', { tone: 0.12 }),
  );
}

const build: BuildModel = () => ({
  class: 'fitting',
  parts: [
    { name: 'brackets', material: 'solid', castsShadow: false, geometry: brackets() },
    { name: 'shaft', material: 'solid', castsShadow: false, position: new Vector3(SHAFT.x, SHAFT.y, 0), geometry: arms() },
    { name: 'blade', material: 'solid', parent: 'shaft', position: new Vector3(HELD.x - SHAFT.x, HELD.y - SHAFT.y, 0), geometry: join(...wing(1), ...wing(-1)) },
    ...nutsAt(FACE, ...NUTS),
  ],
});

export default build;
