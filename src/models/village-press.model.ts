/**
 * Village Press: a book press that comes down on the grass and leaves a house.
 *
 * What the silhouette says: a square frame, a hand wheel with four balls on top, and a brass die
 * with a street of houses cut out of it. The five cuts lie over the five lanes in which houses
 * stand. The screw is in two lengths, one inside the other, or it would not reach the land.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { around, block, crease, ink, join, plate, turned } from './kit.ts';
import { RAIL } from './measures.ts';
import { bolts, handWheel, lampBeam, pegDrumMount, sill } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

type Outline = [number, number][];

/** Where the die rests, and how thick it is. */
const DIE = { bottom: 2.1, height: 0.86, width: 2.1, length: 5.7 };
const PLATEN = DIE.bottom + DIE.height;
/** The beam that holds the nut. */
const BEAM = { bottom: 3.7, top: 4.06 };
const WHEEL = 4.3;
/** One turn of the screw moves it by this much. Three threads run side by side. */
const LEAD = 0.56;

/** The square gateway on each side, with a foot and a head on every post. */
function gateway(side: 1 | -1): BufferGeometry[] {
  const z = side * RAIL.z;
  const foot = RAIL.foot + 0.4;
  const [out, inner, top, under] = [1.8, 1.26, 4.06, 3.52];
  const right: Outline = [[out, foot], [out, top], [-out, top], [-out, foot], [-inner, foot], [-inner, under - 0.3], [-inner + 0.3, under], [inner - 0.3, under], [inner, under - 0.3], [inner, foot]];
  return [
    ink(plate(right, 0.4, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 1.8) * 0.12 }),
    sill(side),
    ...[-1.53, 1.53].flatMap((x) => [
      ink(block(0.74, 0.34, 0.6, { bevel: 0.07, taper: [0.88, 0.88] }).translate(x, foot, z), 'bottle', { tone: 0.05 }),
      bolts(4, 0.13, 0.05, 0.2).rotateY(side > 0 ? 0 : Math.PI).translate(x, 3.79, z),
    ]),
    ink(block(3.84, 0.2, 0.62, { bevel: 0.06 }).translate(0, top - 0.04, z), 'bottle', { tone: 0.15 }),
  ];
}

/** What the screw and the die push against: a beam above, and a bed under the strip. */
const beams = (): BufferGeometry[] => [
  ink(block(0.86, BEAM.top - BEAM.bottom, RAIL.z * 2, { bevel: 0.08 }).translate(0, BEAM.bottom, 0), 'bottle', { tone: 0.1 }),
  ink(turned([[0.5, BEAM.bottom - 0.1], [0.72, BEAM.bottom - 0.1], [0.78, BEAM.bottom - 0.04], [0.78, BEAM.top + 0.02], [0.7, BEAM.top + 0.1], [0.4, BEAM.top + 0.1]], 28), 'bottle', { tone: 0.12 }),
  ink(block(2.3, 0.44, RAIL.z * 2, { bevel: 0.08, taper: [1.1, 1] }).translate(0, -0.66, 0), 'bottle', { tone: -0.1 }),
];

/** A thread, cut as deep as the poster needs. Runs from `bottom` to `top`. */
function thread(radius: number, bottom: number, top: number): BufferGeometry {
  const pitch = LEAD / 3;
  const turns = Math.round((top - bottom) / pitch);
  const profile = Array.from({ length: turns }, (_, i) => {
    const y = bottom + i * pitch;
    return [[radius * 0.82, y], [radius, y + pitch * 0.3], [radius, y + pitch * 0.55], [radius * 0.82, y + pitch * 0.85]] as [number, number][];
  }).flat();
  const geometry = turned(profile, 28);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const around = Math.atan2(position.getX(i), position.getZ(i)) / (Math.PI * 2);
    position.setY(i, position.getY(i) + around * LEAD);
  }
  return crease(geometry);
}

/** One side of a street, cut upwards from y = 0. Every house stands in its own lane, a metre from the next. */
const HOUSES: readonly Outline[] = [
  [[-0.32, 0], [-0.32, 0.3], [-0.42, 0.28], [0, 0.66], [0.42, 0.28], [0.32, 0.3], [0.32, 0]],
  [[-0.36, 0], [-0.36, 0.24], [-0.44, 0.22], [-0.26, 0.52], [0.06, 0.52], [0.06, 0.66], [0.2, 0.66], [0.2, 0.52], [0.26, 0.52], [0.44, 0.22], [0.36, 0.24], [0.36, 0]],
  [[-0.4, 0], [-0.4, 0.4], [-0.46, 0.4], [-0.25, 0.79], [-0.04, 0.4], [0.28, 0.4], [0.44, 0.2], [0.36, 0.2], [0.36, 0]],
  [[-0.32, 0], [-0.32, 0.26], [-0.42, 0.24], [0, 0.62], [0.42, 0.24], [0.32, 0.26], [0.32, 0]],
  [[-0.36, 0], [-0.36, 0.3], [-0.44, 0.28], [-0.24, 0.6], [0.24, 0.6], [0.44, 0.28], [0.36, 0.3], [0.36, 0]],
];

/** The die. Its cuts run right through, so the street shows from either side. */
function die(): BufferGeometry[] {
  const { height, width, length } = DIE;
  const half = length / 2 - 0.3;
  const street: Outline = [[-half, height], [-half, 0], ...HOUSES.flatMap((house, i) => house.map(([x, y]) => [x + i - 2, y] as [number, number])), [half, 0], [half, height]];
  const gable: Outline = [[-width / 2, height], [-width / 2, 0], ...HOUSES[0]!.map(([x, y]) => [x * 1.35, y] as [number, number]), [width / 2, 0], [width / 2, height]];
  const tone = ({ y }: Vector3) => (y - 0.3) * 0.25;
  return [
    ink(plate(street, width, { bevel: 0.05 }).rotateY(Math.PI / 2), 'brass', { tone }),
    // The two ends are cut as well, for whoever looks along the belt.
    ...[-1, 1].map((side) => ink(plate(gable, 0.34, { bevel: 0.05 }).translate(0, 0, side * (half + 0.13)), 'brass', { tone })),
  ];
}

/** Everything that comes down: the die, the red platen over it, and the inner length of the screw. */
const pressing = (): BufferGeometry => join(
  ...die(),
  ink(block(DIE.width + 0.16, 0.2, DIE.length + 0.1, { bevel: 0.06 }).translate(0, DIE.height - 0.04, 0), 'vermilion'),
  ink(block(DIE.width - 0.3, 0.26, DIE.length - 0.8, { bevel: 0.06, taper: [0.55, 0.34] }).translate(0, DIE.height + 0.14, 0), 'vermilion'),
  ink(turned([[0.62, DIE.height + 0.14], [0.6, DIE.height + 0.4], [0.5, DIE.height + 0.46], [0.27, DIE.height + 0.46], [0.27, DIE.height + 1.5], [0, DIE.height + 1.5]], 26), 'vermilion', { tone: 0.05 }),
);

/** The outer length of the screw, with the collar that the inner one slides out of. */
const screw = (): BufferGeometry => join(
  ink(thread(0.46, 0.22, 1.12), 'brass'),
  ink(turned([[0.27, 0], [0.5, 0], [0.55, 0.05], [0.55, 0.18], [0.5, 0.24], [0.27, 0.24]], 26), 'brass', { tone: 0.1 }),
  ink(turned([[0.36, 1.0], [0.36, 1.2], [0.3, 1.26], [0, 1.26]], 20), 'brass', { tone: 0.15 }),
);

/** The hand wheel with a weight on each spoke, so that it is seen to spin. */
const wheel = (): BufferGeometry => join(
  ...handWheel(1.3),
  ...around(4, () => ink(crease(new SphereGeometry(0.24, 16, 11), Math.PI).translate(0, 0, 1.24), 'vermilion', { tone: 0.05 })),
);

const build: BuildModel = () => ({
  class: 'machine',
  parts: [
    { name: 'frame', material: 'solid', geometry: join(...gateway(1), ...gateway(-1), ...beams(), ...pegDrumMount(), lampBeam()) },
    { name: 'wheel', material: 'solid', position: new Vector3(0, WHEEL, 0), geometry: wheel() },
    { name: 'screw', material: 'solid', position: new Vector3(0, PLATEN + 0.34, 0), geometry: screw() },
    { name: 'die', material: 'solid', position: new Vector3(0, DIE.bottom, 0), geometry: pressing() },
  ],
});

export default build;
