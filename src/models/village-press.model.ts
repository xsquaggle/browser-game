/**
 * Village Press: a book press that comes down on the grass and leaves a house.
 *
 * What the silhouette says: a long arm with two heavy balls on top of a square frame, and a brass
 * die under it. Houses are cut into the walls of the die, dark on brass: three in front and a street
 * of five along the belt, one for each lane. The screw is in two lengths, one inside the other, or
 * it would not reach the land.
 */
import { Path, SphereGeometry, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, join, plate, turned } from './kit.ts';
import { FITTINGS, RAIL } from './measures.ts';
import { bolts, horn, pegDrumMount, sill } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

type Outline = [number, number][];

/** Where the die rests, and its size. Its walls are as thick as `wall`. */
const DIE = { bottom: 2.1, height: 0.8, width: 2.16, length: 5.7, wall: 0.2 };
/** The beam that holds the nut. All land passes under it. */
const BEAM = { bottom: 3.45, top: 3.8 };
/** Height of the arm, and how far out its balls sit. */
const ARM = { y: 4.27, reach: 1.62, ball: 0.31 };
/** Where the lower end of the outer screw rests. */
const COLLAR = 3.3;
/** One turn of the screw moves it by this much. Three threads run side by side. */
const LEAD = 0.7;

/** The square gateway on each side. */
function gateway(side: 1 | -1): BufferGeometry[] {
  const z = side * RAIL.z;
  const foot = RAIL.foot + 0.4;
  const right: Outline = [[1.84, foot], [1.84, 3.6]];
  const under: Outline = [[1.34, foot], [1.34, 2.86], [1.16, 3.06], [0.9, 3.12]];
  const mirror = (half: Outline): Outline => half.map(([x, y]) => [-x, y] as [number, number]).reverse();
  return [
    ink(plate([...right, ...mirror(right), ...mirror([...under].reverse()), ...[...under].reverse()], 0.42, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 1.8) * 0.12 }),
    sill(side),
    ...[-1.59, 1.59].flatMap((x) => [
      ink(block(0.68, 0.34, 0.62, { bevel: 0.07, taper: [0.88, 0.88] }).translate(x, foot, z), 'bottle', { tone: 0.05 }),
      bolts(4, 0.12, 0.05, 0.21).rotateY(side > 0 ? 0 : Math.PI).translate(x, 3.33, z),
    ]),
  ];
}

/** What the screw and the die push against: a beam above, and a bed under the strip. The lamp hangs from a bracket. */
function beams(): BufferGeometry[] {
  const { x, y, z } = FITTINGS['work-lamp'];
  return [
    ink(block(0.8, BEAM.top - BEAM.bottom, RAIL.z * 2, { bevel: 0.08 }).translate(0, BEAM.bottom, 0), 'bottle', { tone: 0.1 }),
    ink(turned([[0.45, BEAM.bottom], [0.66, BEAM.bottom], [0.72, BEAM.bottom + 0.06], [0.72, BEAM.top + 0.02], [0.64, BEAM.top + 0.1], [0.4, BEAM.top + 0.1]], 28), 'bottle', { tone: 0.12 }),
    ink(block(2.3, 0.44, RAIL.z * 2, { bevel: 0.08, taper: [1.1, 1] }).translate(0, -0.66, 0), 'bottle', { tone: -0.1 }),
    // Holds the pointer of the peg drum, which hides it from the front.
    ink(block(0.44, 0.7, 0.28, { bevel: 0.07 }).translate(0, 3.5, RAIL.z), 'bottle', { tone: 0.1 }),
    ink(horn([[0.2, y + 0.24, z], [x - 0.2, y + 0.24, z], [x, y + 0.2, z], [x, y + 0.08, z]], () => [0.09, 0.12], { sides: 10, steps: 14 }), 'bottle', { tone: 0.12 }),
  ];
}

/** A thread, cut as deep as the poster needs. Runs from `bottom` to `top`. */
function thread(radius: number, bottom: number, top: number): BufferGeometry {
  const pitch = LEAD / 3;
  const turns = Math.ceil((top - bottom + LEAD) / pitch);
  const profile = Array.from({ length: turns }, (_, i) => {
    const y = bottom - LEAD / 2 + i * pitch;
    return [[radius * 0.82, y], [radius, y + pitch * 0.3], [radius, y + pitch * 0.55], [radius * 0.82, y + pitch * 0.85]] as [number, number][];
  }).flat();
  const geometry = turned(profile, 28);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const around = Math.atan2(position.getX(i), position.getZ(i)) / (Math.PI * 2);
    position.setY(i, Math.min(top, Math.max(bottom, position.getY(i) + around * LEAD)));
  }
  return crease(geometry);
}

/** Height of the edge that runs on under the houses. */
const EDGE = 0.1;

/** A house, seen from its gable. The simplest shape that still says so. */
const house = (x: number, width: number, wall: number, ridge: number): Outline => [
  [x - width / 2, EDGE], [x - width / 2, wall], [x, ridge], [x + width / 2, wall], [x + width / 2, EDGE],
];
/** A house with a chimney on the left of its roof. */
const chimney = (x: number, width: number, wall: number, ridge: number): Outline => {
  const roof = (at: number): [number, number] => [x + at * width, ridge - (ridge - wall) * Math.abs(at) * 2];
  return [
    [x - width / 2, EDGE], [x - width / 2, wall],
    roof(-0.38), [x - width * 0.38, ridge + 0.03], [x - width * 0.2, ridge + 0.03], roof(-0.2),
    [x, ridge], [x + width / 2, wall], [x + width / 2, EDGE],
  ];
};
/** A church: a nave with a low roof, and a tall steeple at its right end. */
const church = (x: number, width: number, ridge: number): Outline => [
  [x - width / 2, EDGE], [x - width / 2, 0.3], [x - width * 0.4, 0.42], [x + width * 0.14, 0.42], [x + width * 0.14, 0.52], [x + width * 0.32, ridge], [x + width / 2, 0.52], [x + width / 2, EDGE],
];

/** One side of a street. Every house stands in its own lane, a metre from the next. */
const STREET: readonly Outline[] = [house(-2, 0.78, 0.36, 0.66), chimney(-1, 0.8, 0.34, 0.62), church(0, 0.84, 0.72), house(1, 0.8, 0.32, 0.62), chimney(2, 0.78, 0.36, 0.64)];
/** Round the corner it goes on, three houses wide. The peg drum hangs over the middle one, so that is the lowest. */
const END: readonly Outline[] = [chimney(-0.67, 0.5, 0.36, 0.62), house(0, 0.5, 0.3, 0.53), church(0.67, 0.52, 0.72)];

/** The die: a brass box with houses cut into its walls, and the dark behind them. */
function die(): BufferGeometry[] {
  const { height, width, length, wall } = DIE;
  const cut = (long: number, houses: readonly Outline[]) => ink(
    plate([[-long / 2, height], [-long / 2, 0], [long / 2, 0], [long / 2, height]], wall, {
      bevel: 0.05,
      holes: houses.map((outline) => new Path(outline.map(([x, y]) => new Vector2(x, y)))),
    }),
    'brass',
    { tone: ({ y }) => (y - 0.3) * 0.25 },
  );
  return [
    ...[1, -1].flatMap((side) => [
      cut(length - 0.04, STREET).rotateY((side * Math.PI) / 2).translate((side * (width - wall)) / 2, 0, 0),
      cut(width, END).rotateY(side > 0 ? 0 : Math.PI).translate(0, 0, (side * (length - wall)) / 2),
    ]),
    ink(block(width - wall, height - 0.1, length - wall).translate(0, 0.04, 0), 'navy'),
  ];
}

/** Everything that comes down: the die, the red platen over it, and the inner length of the screw. */
const pressing = (): BufferGeometry => join(
  ...die(),
  ink(block(DIE.width + 0.1, 0.18, DIE.length + 0.12, { bevel: 0.06 }).translate(0, DIE.height - 0.05, 0), 'vermilion'),
  ink(block(1.5, 0.3, 3.6, { bevel: 0.06, taper: [0.55, 0.3] }).translate(0, DIE.height + 0.13, 0), 'vermilion'),
  ink(turned([[0.27, DIE.height], [0.27, DIE.height + 1.54], [0, DIE.height + 1.54]], 26), 'vermilion', { tone: 0.08 }),
);

/** The outer length of the screw, with the collar that the inner one slides out of. */
const screw = (): BufferGeometry => join(
  ink(thread(0.42, 0.14, 1.22), 'vermilion'),
  ink(turned([[0.27, 0], [0.46, 0], [0.5, 0.05], [0.5, 0.12], [0.45, 0.17], [0.27, 0.17]], 26), 'vermilion', { tone: 0.1 }),
);

/** The arm that drives the screw, with a heavy ball at each end to carry it round. */
const arm = (): BufferGeometry => join(
  ...[-1, 1].flatMap((side) => [
    ink(horn([[side * 0.3, 0, 0], [side * 0.9, 0, 0], [side * ARM.reach, 0, 0]], (t) => [0.17 - 0.06 * t, 0.2 - 0.07 * t], { sides: 12, steps: 6 }), 'vermilion'),
    ink(crease(new SphereGeometry(ARM.ball, 22, 15), Math.PI).translate(side * ARM.reach, 0, 0), 'vermilion', { tone: 0.05 }),
  ]),
  // The hub, long enough to cover the screw above the beam.
  ink(turned([[0.44, BEAM.top + 0.06 - ARM.y], [0.5, BEAM.top + 0.1 - ARM.y], [0.5, 0.12], [0.42, 0.2], [0.3, 0.2]], 26), 'vermilion', { tone: -0.05 }),
  ink(turned([[0.32, 0.18], [0.32, 0.24], [0.24, 0.31], [0, 0.31]], 20), 'brass', { tone: 0.1 }),
);

const build: BuildModel = () => ({
  class: 'machine',
  parts: [
    { name: 'frame', material: 'solid', geometry: join(...gateway(1), ...gateway(-1), ...beams(), ...pegDrumMount()) },
    { name: 'arm', material: 'solid', position: new Vector3(0, ARM.y, 0), geometry: arm() },
    { name: 'screw', material: 'solid', position: new Vector3(0, COLLAR, 0), geometry: screw() },
    { name: 'die', material: 'solid', position: new Vector3(0, DIE.bottom, 0), geometry: pressing() },
  ],
});

export default build;
