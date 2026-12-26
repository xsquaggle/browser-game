/**
 * What the player sees in the first second: the carriage from within. The floor is y = 0 and the
 * land lies towards -z. Everything here stays dark, so that the window is the brightest thing.
 */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { block, crease, curve, ink, join, plate, rod, turned } from '../kit.ts';
import { loft } from './loft.ts';
import { birdcage, blanketRoll, carpetBag, celloCase, hatbox, label, suitcase } from './luggage.ts';
import { CARRIAGE_SIZE, SLIDE, slideZ, windowPath, windowPlaces, windowShape } from './train-parts.ts';

const { body, width, eaves, roof, window: pane, seat, sill } = CARRIAGE_SIZE;
const HALF = width / 2;
const LONG = body - 0.12;
/** The face of the wall towards the land, and of the one behind the player. */
const FAR = -HALF + 0.12;
const NEAR = HALF - 0.12;
/** Between two windows, and at both ends of the row. */
const piers = Array.from({ length: pane.count + 1 }, (_, i) => (i - pane.count / 2) * pane.apart);

const RACK = { height: eaves - 0.12, back: FAR + 0.04, front: FAR + 0.62 } as const;
/** One long bench. Its rail runs along the top of the back rests. */
const benchLength = (seats: number) => seats * seat.apart + 0.1;
const BENCH = benchLength(seat.count);

/** What people have brought, from the left, with the middle window at x = 0. The last three say what it looks like from afar. */
const luggage: readonly [x: number, turn: number, piece: () => BufferGeometry, tag: InkName | null, colour: InkName, wide: number, tall: number][] = [
  [-5.45, 0.05, () => suitcase(0.74, 0.3, 'timber'), 'paper', 'timber', 0.74, 0.3],
  [-4.72, 0, () => hatbox(0.17, 0.26, 'paper', 'vermilion'), null, 'paper', 0.34, 0.26],
  [-3.85, -0.04, () => suitcase(0.66, 0.34, 'lilac', 'navy'), 'paper', 'lilac', 0.66, 0.34],
  [-3.05, 0.1, () => carpetBag('meadow'), 'paper', 'meadow', 0.5, 0.25],
  [-2.3, 0, () => blanketRoll(0.56, 'rust', 'plum'), null, 'rust', 0.56, 0.24],
  [-1.2, 0.03, () => suitcase(0.8, 0.31, 'wheat', 'navy'), 'paper', 'wheat', 0.8, 0.31],
  [-0.42, 0, () => hatbox(0.18, 0.27, 'paper', 'lilac'), null, 'paper', 0.36, 0.27],
  [0.55, -0.02, () => celloCase('meadow'), 'paper', 'meadow', 1.3, 0.3],
  [1.6, 0, birdcage, null, 'brass', 0.32, 0.32],
  [2.3, 0.06, () => suitcase(0.56, 0.28, 'lilac', 'navy'), 'paper', 'lilac', 0.56, 0.28],
  [3.1, -0.05, () => carpetBag('rust'), 'paper', 'rust', 0.5, 0.25],
  [4.0, 0.02, () => suitcase(0.76, 0.33, 'pine', 'timber'), 'paper', 'pine', 0.76, 0.33],
  [4.78, 0, () => blanketRoll(0.5, 'lilac', 'timber'), null, 'lilac', 0.5, 0.24],
  [5.45, 0, () => suitcase(0.6, 0.26, 'wheat', 'plum'), 'paper', 'wheat', 0.6, 0.26],
];

/**
 * One half of a pair of curtains, gathered by a brass band. `side` says at which edge of the window.
 * Every fold is two flat strips of cloth, a light one and a dark one. Only the edge at the window catches light.
 */
function curtain(x: number, side: 1 | -1): BufferGeometry {
  const outer = pane.width / 2 + 0.17;
  const top = pane.height + pane.tall / 2 + 0.15;
  const tie = pane.height - 0.2;
  const low = sill.height + 0.02;
  // How far the cloth reaches into the window, from the ledge up to the rail.
  const inner = curve([[0.23, low], [0.17, tie - 0.17], [0.12, tie], [0.25, pane.height + 0.04], [0.35, pane.height + 0.34], [0.37, top]], 2);
  const across = 8;
  const point = ([reach, y]: readonly [number, number], i: number) => {
    // Light strips are broader than dark ones.
    const u = (i + (i % 2) * 0.24) / across;
    return [x + side * (outer - reach * u), y, FAR + (i % 2 ? 0.128 : 0.192)] as const;
  };
  const edge = inner.map((row) => {
    const [at, y, z] = point(row, across);
    return [[at, y, z], [at - side * 0.014, y, z - 0.02], [at, y, FAR + 0.09]] as const;
  });
  return join(
    ...Array.from({ length: across }, (_, i) =>
      ink(loft(inner.map((row) => [point(row, i), point(row, i + 1)]), { closed: false, flip: side > 0, fold: 60 }), i % 2 ? 'plum' : 'vermilion', { tone: -0.5 })),
    ink(loft(edge, { closed: false, flip: side > 0, fold: 60 }), 'vermilion', { tone: 0.42 }),
    ink(block(0.19, 0.06, 0.16, { bevel: 0.02 }).translate(x + side * (outer - 0.05), tie - 0.03, FAR + 0.14), 'brass'),
  );
}

/** A globe on a brass cup, on the pier between two windows. It is lit once the train has started. */
function lamp(x: number): BufferGeometry[] {
  const y = pane.height + 0.2;
  const z = FAR + 0.24;
  return [
    ink(crease(new SphereGeometry(0.1, 20, 10), Math.PI).translate(x, y + 0.1, z), 'globe'),
    ink(turned([[0, -0.07], [0.045, -0.06], [0.085, 0.01], [0.07, 0.035]], 18).translate(x, y, z), 'brass'),
    ink(block(0.05, 0.05, 0.24, { bevel: 0.015 }).translate(x, y - 0.08, FAR + 0.12), 'brass'),
    ink(block(0.11, 0.2, 0.05, { bevel: 0.02 }).translate(x, y - 0.155, FAR + 0.02), 'brass'),
  ];
}

/**
 * A railway for the crank, which slides aside on it once it is the regulator. It runs from the middle of the ledge to
 * the post on the right, where the ledge is broader, and ends at a pair of buffers. A hint that the crank will move.
 */
function slide(): BufferGeometry[] {
  const top = sill.height;
  const end = SLIDE.x + 0.27;
  const rail = (side: number) => rod(Array.from({ length: 11 }, (_, i) => {
    const x = -0.3 + ((end + 0.3) * i) / 10;
    return [x, top + 0.008, sill.z + slideZ(x) + side * 0.075] as const;
  }), 0.013, { sides: 5, bend: true, steps: 18 });
  const sleepers = Array.from({ length: 13 }, (_, i) => {
    const x = -0.27 + ((end + 0.2) * i) / 12;
    const turn = Math.atan2(slideZ(x + 0.02) - slideZ(x - 0.02), 0.04);
    return ink(block(0.05, 0.008, 0.23, { bevel: 0.003 }).rotateY(-turn).translate(x, top, sill.z + slideZ(x)), 'plum');
  });
  // What the ledge is broader by, on a bracket.
  const shelf = plate([[0.5, 0], [0.72, 0.17], [end + 0.1, 0.17], [end + 0.22, 0.09], [end + 0.22, 0]], 0.07, { bevel: 0.02 });
  return [
    ink(rail(-1), 'brass', { tone: 1 }),
    ink(rail(1), 'brass', { tone: 1 }),
    ...sleepers,
    ink(shelf.rotateX(Math.PI / 2).translate(0, top - 0.035, FAR + 0.34), 'timber'),
    ink(block(0.045, 0.055, 0.25, { bevel: 0.012 }).translate(end + 0.02, top + 0.05, sill.z + SLIDE.z), 'bottle', { tone: 0.4 }),
    ...[-1, 1].map((side) => ink(plate([[-0.01, 0], [0.13, 0], [0.035, 0.09], [-0.01, 0.09]], 0.03, { bevel: 0.006 }).translate(end + 0.02, top, sill.z + SLIDE.z + side * 0.075), 'bottle')),
    ...[-1, 1].map((side) => ink(turned([[0.014, 0], [0.014, 0.03], [0.036, 0.035], [0.032, 0.05], [0, 0.054]], 12).rotateZ(Math.PI / 2).translate(end, top + 0.078, sill.z + SLIDE.z + side * 0.075), 'brass', { tone: 0.5 })),
  ];
}

/** Plum boards with holes for the windows. */
function windowWall(z: number): BufferGeometry {
  const holes = windowPlaces.map((x) => windowPath(x, pane.height, pane.width, pane.tall));
  return ink(plate([[-LONG / 2, 0], [LONG / 2, 0], [LONG / 2, eaves], [-LONG / 2, eaves]], 0.03, { bevel: 0, holes }).translate(0, 0, z), 'plum');
}

/** The frame around a window that people look out of. */
function frame(x: number): BufferGeometry {
  const hole = windowPath(x, pane.height, pane.width - 0.05, pane.tall - 0.05, 0.28);
  return ink(plate(windowShape(x, pane.height, pane.width + 0.2, pane.tall + 0.2, 0.38), 0.07, { bevel: 0.025, holes: [hole] }).translate(0, 0, FAR + 0.025), 'timber');
}

export function carriageInside(): BufferGeometry {
  const pieces: BufferGeometry[] = [
    windowWall(FAR - 0.01),
    windowWall(NEAR + 0.01),
    ...windowPlaces.map(frame),
    ink(block(LONG, 0.06, width - 0.2, { bevel: 0 }).translate(0, -0.06, 0), 'plum'),
    ink(block(LONG - 1.6, 0.02, 0.9, { bevel: 0 }).translate(0, 0, 0.55), 'vermilion', { tone: -0.3 }),
  ];

  // The ceiling, with a rib over every pier.
  const vault = (inset: number): [number, number][] => Array.from({ length: 11 }, (_, i) => {
    const angle = (i / 10) * Math.PI;
    return [Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.82 * (HALF - 0.1 - inset), eaves - 0.04 + Math.sin(angle) ** 0.9 * (0.62 - inset)];
  });
  const arches = (inset: number, thick: number, deep: number) => plate([...vault(inset), ...vault(inset + thick).reverse()].reverse(), deep, { bevel: Math.min(thick, deep) * 0.25 }).rotateY(-Math.PI / 2);
  pieces.push(ink(plate([...vault(0), ...vault(0.03).reverse()].reverse(), LONG, { bevel: 0 }).rotateY(-Math.PI / 2), 'bottle'));
  for (const x of piers) pieces.push(ink(arches(0.02, 0.09, 0.16).translate(x * 0.995, 0, 0), 'timber'));

  // The ledge under the windows, on boards.
  pieces.push(
    ink(block(LONG, 0.07, 0.36, { bevel: 0.02 }).translate(0, sill.height - 0.07, FAR + 0.17), 'timber'),
    ink(block(LONG, 0.045, 0.045, { bevel: 0.015 }).translate(0, sill.height - 0.06, FAR + 0.36), 'brass'),
  );
  pieces.push(...slide());
  for (const x of windowPlaces) pieces.push(ink(block(pane.width - 0.1, 0.6, 0.04, { bevel: 0.018 }).translate(x, 0.18, FAR + 0.02), 'timber', { tone: -0.2 }));

  for (const x of windowPlaces) {
    pieces.push(curtain(x, 1), curtain(x, -1));
    pieces.push(ink(rod([[x - pane.width / 2 - 0.24, pane.height + pane.tall / 2 + 0.17, FAR + 0.13], [x + pane.width / 2 + 0.24, pane.height + pane.tall / 2 + 0.17, FAR + 0.13]], 0.026, { sides: 6 }), 'brass'));
  }
  for (const x of piers) pieces.push(...lamp(x * 0.985));

  // The rack: four rails on brass brackets.
  for (let i = 0; i < 4; i++) {
    const z = RACK.back + ((i + 0.5) / 4) * (RACK.front - RACK.back);
    pieces.push(ink(block(LONG, 0.03, 0.05, { bevel: 0.008 }).translate(0, RACK.height - 0.03, z), 'plum', { tone: 0.25 }));
  }
  pieces.push(ink(rod([[-LONG / 2, RACK.height + 0.035, RACK.front], [LONG / 2, RACK.height + 0.035, RACK.front]], 0.034, { sides: 7 }), 'brass'));
  for (const x of piers) {
    // A quarter of an arch, thin at the front and broad where it meets the wall.
    const bracket: [number, number][] = [[0, 0], [0, -0.34], [0.07, -0.34], ...curve([[0.1, -0.26], [0.2, -0.13], [0.36, -0.07], [0.62, -0.05]], 3), [0.62, 0]];
    pieces.push(ink(plate(bracket, 0.08, { bevel: 0.02 }).rotateY(-Math.PI / 2).translate(x * 0.985, RACK.height - 0.02, FAR), 'brass'));
  }
  for (const [x, turn, piece] of luggage) pieces.push(piece().rotateY(turn).translate(x, RACK.height, (RACK.back + RACK.front) / 2 + 0.05));

  pieces.push(bench(seat.count));

  // The end walls, with their doors.
  for (const facing of [1, -1]) {
    const x = facing * (LONG / 2 - 0.03);
    const wall = [[-HALF + 0.1, 0], [HALF - 0.1, 0], ...vault(0.01)] as [number, number][];
    pieces.push(
      ink(plate(wall, 0.05, { bevel: 0 }).rotateY(-Math.PI / 2).translate(x, 0, 0), 'plum'),
      ink(plate(windowShape(0, 1.02, 0.92, 1.96, 0.42), 0.06, { bevel: 0.02 }).rotateY(-Math.PI / 2).translate(x - facing * 0.03, 0.02, 0), 'timber'),
      ink(plate(windowShape(0, 1.42, 0.56, 0.68, 0.28), 0.04, { bevel: 0.012 }).rotateY(-Math.PI / 2).translate(x - facing * 0.055, 0, 0), 'brass'),
      ink(plate(windowShape(0, 1.42, 0.46, 0.58, 0.23), 0.04, { bevel: 0 }).rotateY(-Math.PI / 2).translate(x - facing * 0.065, 0, 0), 'pane'),
    );
  }
  return join(...pieces);
}

/** One long bench that faces -z, buttoned to a brass rail. Its back rests come in pairs of seats, one for each window. */
export function bench(seats: number): BufferGeometry {
  const long = benchLength(seats);
  const pairs = Array.from({ length: seats / 2 }, (_, i) => (i - (seats / 2 - 1) / 2) * pane.apart);
  return join(
    ink(block(long, seat.height - 0.16, 0.5, { bevel: 0.03 }).translate(0, 0, seat.z), 'plum'),
    ink(block(long, 0.18, 0.64, { bevel: 0.06 }).translate(0, seat.height - 0.18, seat.z), 'vermilion'),
    ink(rod([[-long / 2, 1.03, seat.z + 0.45], [long / 2, 1.03, seat.z + 0.45]], 0.036, { sides: 7 }), 'brass'),
    ...pairs.map((x) => ink(plate(windowShape(0, 0.77, pane.apart - 0.06, 0.52, 0.12), 0.13, { bevel: 0.045, steps: 4 }).rotateX(0.12).translate(x, 0.02, seat.z + 0.32), 'vermilion', { tone: ({ y }) => (y - 0.9) * 0.5 })),
  );
}

/** Everything that dangles from the front of the rack, at this height. */
const HANGS = { y: RACK.height + 0.02, z: RACK.front + 0.045 } as const;

/** Labels by where they hang along the carriage. The two that a passenger looks past come by themselves, and can swing. */
export function hangings(): { place: Vector3; geometry: BufferGeometry }[] {
  const labels = luggage.flatMap(([x, , , tag], i) => (tag ? [{ x: x + (i % 2 ? 0.16 : -0.14), geometry: label(tag) }] : []));
  const inView = (x: number) => Math.abs(x) < 1.5;
  const others = labels.filter(({ x }) => !inView(x)).map(({ x, geometry }, i) => geometry.rotateZ((i % 3) * 0.12 - 0.12).translate(x, 0, 0));
  return [
    { place: new Vector3(0, HANGS.y, HANGS.z), geometry: join(...others) },
    ...labels.filter(({ x }) => inView(x)).map(({ x, geometry }) => ({ place: new Vector3(x, HANGS.y, HANGS.z), geometry })),
  ];
}

/** The inside of a carriage that nobody enters: what shows through its windows from across the shed. */
export function insideFromAfar(): BufferGeometry {
  const cloth = (x: number, side: 1 | -1) => {
    const [out, top, tie, low] = [pane.width / 2 + 0.17, pane.height + pane.tall / 2 + 0.15, pane.height - 0.2, sill.height];
    const row = ([reach, y]: readonly [number, number]) => [[x + side * (out - reach), y, FAR + 0.18], [x + side * out, y, FAR + 0.18], [x + side * out, y, FAR + 0.08], [x + side * (out - reach), y, FAR + 0.08]] as const;
    return ink(loft(([[0.23, low], [0.12, tie], [0.3, tie + 0.42], [0.37, top]] as const).map(row), { flip: side < 0 }), 'vermilion', { tone: -0.1 });
  };
  const box = (width: number, height: number, deep: number) => block(width, height, deep, { bevel: 0 });
  return join(
    windowWall(FAR - 0.01),
    windowWall(NEAR + 0.01),
    ink(box(LONG, 0.06, width - 0.2).translate(0, -0.06, 0), 'plum'),
    ink(plate([[-HALF + 0.1, eaves - 0.04], [HALF - 0.1, eaves - 0.04], [HALF * 0.6, roof - 0.14], [-HALF * 0.6, roof - 0.14]], LONG, { bevel: 0 }).rotateY(-Math.PI / 2), 'bottle'),
    ...[1, -1].map((facing) => ink(box(0.05, eaves, width - 0.2).translate(facing * (LONG / 2 - 0.03), 0, 0), 'plum')),
    ink(box(LONG, 0.07, 0.36).translate(0, sill.height - 0.07, FAR + 0.17), 'timber'),
    ink(box(LONG, 0.05, RACK.front - RACK.back).translate(0, RACK.height - 0.05, (RACK.front + RACK.back) / 2), 'brass'),
    ink(box(BENCH, seat.height, 0.6).translate(0, 0, seat.z), 'vermilion'),
    ink(box(BENCH, 0.5, 0.13).translate(0, 0.52, seat.z + 0.38), 'vermilion'),
    ...windowPlaces.flatMap((x) => [cloth(x, 1), cloth(x, -1)]),
    ...piers.map((x) => ink(crease(new SphereGeometry(0.11, 8, 5), Math.PI).translate(x * 0.985, pane.height + 0.3, FAR + 0.24), 'globe')),
    ...luggage.map(([x, , , , colour, wide, tall]) => ink(box(wide, tall, 0.28).translate(x, RACK.height, (RACK.back + RACK.front) / 2), colour)),
  );
}
