/**
 * Plough, a fitting for the Crimper: a brass snow plough that shoves whatever stands off the land, ahead of the roller.
 *
 * What the silhouette says: the blade of a locomotive. Two wings sweep back from a sharp prow at the entrance of the
 * bay. The machine's own leg hides most of that from the front, so an outer wing stands before the leg and shows the
 * section of the blade, a curled bow. All three hang on red arms on one shaft and are lifted together.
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

/** The outer wing: where it stands across the strip, where its tip is, and how low it reaches: over the boxes of the line shaft. */
const OUTER = { from: 4.16, to: 4.6, tip: -1.98, foot: 0.04 };
/** Its section, from the tip up the hollow face, over the curl, and down the back to the heel. */
const BOW = [[0, 0], [0.32, 0.1], [0.55, 0.34], [0.62, 0.68], [0.53, 1], [0.27, 1.25]] as const;
const CREST = [[0.27, 1.25], [0.46, 1.33], [0.78, 1.12]] as const;
const HEEL = [[0.78, 1.12], [1.1, 0.64], [1.42, 0.2], [1.42, 0]] as const;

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

/**
 * The outer wing, before the leg. It clears the rail, and it is what the player sees of the plough from the front:
 * its section, a curled bow that points against the travel. It stands clear of the leg, where the blade itself is hidden.
 */
function outerWing(): BufferGeometry[] {
  const at = (points: readonly (readonly [number, number])[], z: number, back: number, small: number): Point[] =>
    points.map(([x, y]) => [OUTER.tip + back + x * small - HELD.x, OUTER.foot + y * small - HELD.y, z] as const);
  const between = (points: readonly (readonly [number, number])[]) => [at(points, OUTER.from, 0, 1), at(points, OUTER.to, 0.2, 0.96)];
  const open = { closed: false, flip: true };
  const front = (points: readonly (readonly [number, number])[], proud = 0): Point[] => at(points, OUTER.to + proud, 0.2, 0.96);
  const cap = front([...BOW, ...CREST.slice(1), ...HEEL.slice(1)]);
  const [bow, heel] = [[...BOW, CREST[1]!], [...HEEL]];
  // The dark edge keeps its brass apart from that of the rollers behind it.
  const stripe = [bow, bow.map(([x, y], i) => [x + (i === 0 ? 0.34 : i === 1 ? 0.2 : 0.14), y] as const)];
  const edge = [heel, heel.map(([x, y], i) => [x - (i === 3 ? 0.2 : 0.15), y - (i === 0 ? 0.04 : 0)] as const)];
  return [
    ink(loft(between(BOW), open), 'brass', { tone: ({ y }) => (y + HELD.y) * 0.55 - 0.3 }),
    ink(loft(between(CREST), open), 'paper'),
    ink(loft(between(HEEL), open), 'navy'),
    ink(loft([cap, cap.map(() => middleOf(cap))], { caps: false, flip: true }), 'brass'),
    ink(loft(stripe.map((points) => front(points, 0.012)), open), 'paper'),
    ink(loft(edge.map((points) => front(points, 0.012)), open), 'navy'),
  ];
}

/** The arms on their shaft, which also goes through the bracket in front. Turns around the shaft. */
function arms(): BufferGeometry {
  const [x, y] = [HELD.x - SHAFT.x, HELD.y - SHAFT.y];
  const long = Math.hypot(x, y);
  const angle = Math.atan2(y, x);
  const arm = [[-0.2, -0.12], [0, -0.2], [long, -0.13], [long + 0.12, 0], [long, 0.13], [0, 0.2], [-0.2, 0.12]] as const;
  const reach = HALF + 0.1;
  return join(
    ...[-1, 1].map((side) => ink(plate(arm, 0.14, { bevel: 0.03 }).rotateZ(angle).translate(0, 0, side * reach), 'vermilion')),
    ...[-1, 1].map((side) => ink(turned([[0.1, 0], [0.1, 1.24]], 8).rotateX((side * Math.PI) / 2).translate(0, 0, side * reach), 'vermilion', { tone: -0.2 })),
    // The third arm, before the leg, which carries the outer wing.
    ink(plate(arm, 0.1, { bevel: 0 }).rotateZ(angle).translate(0, 0, OUTER.from - 0.07), 'vermilion'),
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
  firstLook: { turn: 110 },
  parts: [
    { name: 'brackets', material: 'solid', castsShadow: false, geometry: brackets() },
    { name: 'shaft', material: 'solid', castsShadow: false, position: new Vector3(SHAFT.x, SHAFT.y, 0), geometry: arms() },
    { name: 'blade', material: 'solid', parent: 'shaft', position: new Vector3(HELD.x - SHAFT.x, HELD.y - SHAFT.y, 0), geometry: join(...wing(1), ...wing(-1), ...outerWing()) },
    ...nutsAt(FACE, ...NUTS),
  ],
});

export default build;
