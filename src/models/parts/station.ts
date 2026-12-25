/**
 * The station, Nearly, in the six parts in which the works builds it. Each part stands where it belongs in
 * the finished station: the origin is on the land, in the middle of the section, and +z is towards the train.
 *
 * Only the platform bends with the wheels, so its model is one slice for one cell. The rest is rigid, with
 * feet that reach far enough into the land to hide the gap on the smallest wheel.
 */
import { BoxGeometry, SphereGeometry } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { block, crease, ink, join, plate, rod, turned } from '../kit.ts';
import { CELL, LAND_TOP } from '../measures.ts';
import { chimney, patch, roof, slope } from './buildings.ts';
import { arc, archway, pathOf, ring, sheet, slab, span, surface } from './ironwork.ts';
import { lettering } from './lettering.ts';
import { hatbox, suitcase } from './luggage.ts';

type Point = readonly [number, number];

/** What the name board says: `signs.station` in src/words/ending.ts. */
export const STATION_NAME = 'Nearly';

/** How high the platform is, and how deep everything else is rooted. */
export const PLATFORM = { top: 0.2, front: 2.9, back: -2.12, foot: -0.26 } as const;
const { top: TOP, foot: FOOT } = PLATFORM;

/** The board stands to one side, or it would hide the door and the bench from the train. */
const SIGN = { z: 2.4, middle: -0.82, x: 0.6, foot: 0.7, head: 1.06, post: 1.24, letters: 0.195 };
const HOUSE = { length: 2.6, front: -0.4, back: -2.08, wall: 1.46, thick: 0.14 };
const MIDDLE = (HOUSE.front + HOUSE.back) / 2;
const ROOF = { length: 2.96, depth: 2.3, height: 1.24, sag: 0.07, thick: 0.12 };
const EAVES = HOUSE.wall - 0.04;
const AWNING = { half: 1.5, stripes: 11, back: { z: -0.74, y: 2.14 }, front: { z: 1.78, y: 1.7 }, thick: 0.05, valance: 0.15, post: { x: 1.27, z: 1.5 } };
const CLOCK = { wide: 0.98, deep: 0.74, z: -0.83, foot: 2.04, eaves: 2.98, y: 2.55, radius: 0.4, small: { x: 0.4, y: 1.17, z: 1.5, radius: 0.19 } };

/** A profile of z and y drawn out along the strip. */
const along = (profile: readonly Point[], length: number, bevel = 0): BufferGeometry =>
  plate(profile.map(([z, y]) => [-z, y]), length, { bevel }).rotateY(Math.PI / 2);

/** The line that nobody may cross. */
const line = (length: number) => ink(surface(1, 1, (u, v) => [(u - 0.5) * length, TOP + 0.004, PLATFORM.front - 0.14 - v * 0.2]), 'wheat', { tone: 0.1 });

/**
 * One cell of the platform: a coping stone on a wall of bricks. Round a wheel the stones move apart
 * like the fingers of a hand, by 3 cm at most, and show the bricks between them.
 */
export function platform(): BufferGeometry {
  const { top, front, back } = PLATFORM;
  return join(
    ink(along([[back, 0.09], [front, 0.09], [front, top], [back, top]], CELL, 0.014), 'paper', { tone: 0.04 }),
    ink(along([[back + 0.08, FOOT / 2], [front - 0.08, FOOT / 2], [front - 0.08, top - 0.05], [back + 0.08, top - 0.05]], CELL + 0.02), 'timber', { tone: -0.1 }),
    line(CELL - 0.03),
  );
}

export const platformFar = (): BufferGeometry => join(
  ink(crease(span([-CELL / 2, FOOT / 2, PLATFORM.back], [CELL / 2, TOP, PLATFORM.front])), 'paper', { tone: 0.04 }),
  line(CELL),
);

/** The outline of the board: level at the foot, and a low arch over the name. */
function boardShape(half: number, foot: number, head: number, rise: number): Point[] {
  const radius = (half * half + rise * rise) / (2 * rise);
  const angle = (Math.asin(half / radius) * 180) / Math.PI;
  return [[-half, foot], [half, foot], ...arc(0, head + rise - radius, radius, 90 - angle, 90 + angle, 14)];
}

/** A name and nothing else on an empty platform. That is the joke, for several laps. */
export function sign(): BufferGeometry {
  const { x, foot, head, post, letters } = SIGN;
  const posts = [-x, x].map((at) => ink(turned([
    [0.1, FOOT], [0.1, TOP + 0.1], [0.075, TOP + 0.14], [0.052, TOP + 0.2], [0.046, post - 0.12], [0.09, post - 0.09], [0.09, post - 0.04],
    [0.05, post], [0.082, post + 0.06], [0.07, post + 0.12], [0.026, post + 0.19], [0, post + 0.3],
  ], 16).translate(at, 0, 0), 'bottle'));
  return join(
    ...posts,
    ink(plate(boardShape(x - 0.03, foot, head, 0.13), 0.08, { bevel: 0.02, steps: 1 }), 'bottle'),
    ink(plate(boardShape(x - 0.1, foot + 0.07, head - 0.05, 0.1), 0.11, { bevel: 0.015, steps: 1 }), 'paper', { tone: 0.06 }),
    ...[0, Math.PI].map((turn) => lettering(STATION_NAME.toUpperCase(), letters, 'bottle', 0.17).translate(0, foot + 0.145, 0.058).rotateY(turn)),
    // Two scrolls take the weight of the board.
    ...[-1, 1].map((side) => ink(rod([[side * (x - 0.03), 0.42, 0], [side * (x - 0.2), 0.46, 0], [side * (x - 0.3), foot + 0.01, 0]], 0.022, { bend: true, sides: 6, steps: 6 }), 'bottle')),
  ).translate(SIGN.middle, 0, SIGN.z);
}

export const signFar = (): BufferGeometry => join(
  ...[-SIGN.x, SIGN.x].map((x) => ink(crease(slab(0.1, SIGN.post + 0.2 - FOOT, 0.1)).translate(x, FOOT, 0), 'bottle')),
  ink(crease(slab(SIGN.x * 2, 0.52, 0.08)).translate(0, SIGN.foot, 0), 'bottle'),
  ink(crease(slab(SIGN.x * 2 - 0.2, 0.38, 0.1)).translate(0, SIGN.foot + 0.07, 0), 'paper', { tone: 0.06 }),
).translate(SIGN.middle, 0, SIGN.z);

/** Height of the roof's surface at a depth, measured from the middle of the house. */
const roofAt = (z: number): number => EAVES + slope(z / (ROOF.depth / 2)) * ROOF.height;

/** What lies under the roof from eaves to eaves: a line this far below its surface. */
function underRoof(half: number, down: number, steps = 12): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const z = half - (i / steps) * half * 2;
    return [z, roofAt(z) - down] as const;
  });
}

interface Opening { x: number; foot: number; wide: number; high: number }
const DOOR: Opening = { x: 0, foot: TOP, wide: 0.62, high: 1.02 };
const WINDOWS: readonly Opening[] = [-0.86, 0.86].map((x) => ({ x, foot: TOP + 0.36, wide: 0.5, high: 0.68 }));
const PLINTH = TOP + 0.13;

/** A window with a round head, set back into the wall whose face is z = 0. By night somebody has left the light on. */
function glazing({ x, foot, wide, high }: Opening): BufferGeometry {
  const outline = (inset: number) => archway(wide - inset * 2, inset, high - inset, 8);
  return join(
    ink(plate(outline(-0.045), 0.05, { bevel: 0.012, holes: [pathOf([...outline(0.025)].reverse())] }).translate(0, 0, 0.012), 'timber'),
    ink(plate(outline(0), 0.02, { bevel: 0 }).translate(0, 0, -0.06), 'litPane'),
    ink(block(0.035, high - 0.03, 0.04, { bevel: 0 }).translate(0, 0.01, -0.035), 'timber'),
    ink(block(wide - 0.03, 0.035, 0.04, { bevel: 0 }).translate(0, high * 0.52, -0.035), 'timber'),
    ink(block(wide + 0.2, 0.05, 0.11, { bevel: 0.012 }).translate(0, -0.075, 0.02), 'paper', { tone: 0.12 }),
  ).translate(x, foot, 0);
}

/** Two leaves under a fanlight. They are shut: the waiting room is waiting. */
function doorway({ wide, high, foot }: Opening): BufferGeometry {
  const spring = high - wide / 2;
  return join(
    ink(plate(archway(wide, 0, high, 10), 0.03, { bevel: 0 }).translate(0, 0, -0.08), 'litPane'),
    // One outline round the opening, because a hole that shares an edge with its plate is not cut.
    ink(plate([...archway(wide + 0.1, 0, high + 0.05, 10), ...[...archway(wide - 0.05, 0, high - 0.025, 10)].reverse()], 0.05, { bevel: 0.012 }).translate(0, 0, 0.012), 'timber'),
    ...[-1, 1].map((side) => join(
      ink(block(wide / 2 - 0.045, spring - 0.02, 0.05, { bevel: 0.012 }), 'bottle'),
      ink(block(wide / 2 - 0.15, spring * 0.36, 0.05, { bevel: 0.012 }).translate(0, spring * 0.52, 0.012), 'bottle', { tone: 0.25 }),
      ink(block(wide / 2 - 0.15, spring * 0.26, 0.05, { bevel: 0.012 }).translate(0, spring * 0.13, 0.012), 'bottle', { tone: 0.25 }),
    ).translate(side * (wide / 4 - 0.006), 0, -0.04)),
    ink(crease(new SphereGeometry(0.026, 8, 6)).translate(0.05, spring * 0.46, 0.012), 'glow'),
    ink(block(wide - 0.02, 0.05, 0.06, { bevel: 0.01 }).translate(0, spring - 0.025, -0.035), 'timber'),
    ...[-36, 0, 36].map((degrees) => ink(block(0.024, wide / 2, 0.03, { bevel: 0 }).rotateZ((degrees * Math.PI) / 180).translate(0, spring, -0.05), 'timber')),
  ).translate(0, foot, 0);
}

/** A bench on iron legs, and somebody's luggage. Its owner has gone to ask. */
function bench(x: number): BufferGeometry {
  const seat = TOP + 0.25;
  return join(
    ...[0, 1, 2].map((i) => ink(block(0.86, 0.03, 0.07, { bevel: 0.01 }).translate(0, seat, 0.02 + i * 0.085), 'timber', { tone: 0.12 })),
    ...[0, 1].map((i) => ink(block(0.86, 0.075, 0.025, { bevel: 0.01 }).translate(0, seat + 0.09 + i * 0.1, -0.035 - i * 0.012), 'timber', { tone: 0.12 })),
    ...[-0.34, 0.34].flatMap((at) => [
      ink(rod([[at, TOP - 0.02, 0.22], [at, seat - 0.05, 0.17], [at, seat, 0.02], [at, seat + 0.27, -0.06]], 0.018, { bend: true, sides: 5, steps: 7 }), 'bottle'),
      ink(rod([[at, TOP - 0.02, -0.03], [at, seat, 0.03]], 0.018, { sides: 5 }), 'bottle'),
    ]),
    suitcase(0.52, 0.36, 'plum', 'brass').scale(0.62, 0.62, 0.62).translate(-0.24, seat + 0.03, 0.1),
    hatbox(0.17, 0.2, 'lilac', 'navy').scale(0.62, 0.62, 0.62).translate(0.06, seat + 0.03, 0.1),
  ).translate(x, 0, HOUSE.front + 0.12);
}

/** Walls, windows and a door. Nobody has thought of a roof yet, so the rafters stand bare. */
export function house(): BufferGeometry {
  const { length, front, back, wall, thick } = HOUSE;
  const half = length / 2;
  const depth = (front - back) / 2;
  const notch = archway(DOOR.wide, TOP - 0.05, TOP + DOOR.high, 10).reverse();
  const holes = (openings: readonly Opening[]) => openings.map(({ x, foot, wide, high }) => pathOf(archway(wide, 0, high, 8).map(([a, b]) => [a + x, b + foot] as Point).reverse()));
  // The gables stand a finger's breadth inside the corners, or two faces would lie in one plane there.
  const step = 0.012;
  const gable = underRoof(depth - step, 0.06);
  const side: Opening = { x: 0, foot: TOP + 0.36, wide: 0.5, high: 0.68 };
  const pale = { tone: 0.04 };
  return join(
    // The front, with a hole for each window and the door cut up from its foot.
    ink(plate([[-half, FOOT], [-DOOR.wide / 2, FOOT], ...notch, [DOOR.wide / 2, FOOT], [half, FOOT], [half, wall], [-half, wall]], thick, { bevel: 0.015, holes: holes(WINDOWS) }).translate(0, 0, front - thick / 2), 'paper', pale),
    ink(plate([[-half, FOOT], [half, FOOT], [half, wall], [-half, wall]], thick, { bevel: 0.015, holes: holes(WINDOWS) }).translate(0, 0, back + thick / 2), 'paper', pale),
    ...[-1, 1].map((end) => join(
      ink(plate([[step - depth, FOOT], [depth - step, FOOT], ...gable], thick, { bevel: 0.015, holes: holes([side]) }), 'paper', pale),
      glazing(side).translate(0, 0, thick / 2),
    ).rotateY((end * Math.PI) / 2).translate(end * (half - thick / 2 - step), 0, MIDDLE)),
    ...WINDOWS.map((opening) => glazing(opening).translate(0, 0, front)),
    ...WINDOWS.map((opening) => glazing(opening).rotateY(Math.PI).translate(0, 0, back)),
    doorway(DOOR).translate(0, 0, front),
    // The plinth goes round the house and stops at the door.
    ...[-1, 1].map((end) => {
      const [from, to] = [DOOR.wide / 2 + 0.05, half + 0.05];
      return ink(block(to - from, PLINTH - FOOT, 0.1, { bevel: 0.02 }).translate((end * (from + to)) / 2, FOOT, front), 'bottle');
    }),
    ink(block(length + 0.1, PLINTH - FOOT, 0.1, { bevel: 0.02 }).translate(0, FOOT, back), 'bottle'),
    ...[-1, 1].map((end) => ink(block(0.1, PLINTH - FOOT, depth * 2 + 0.1, { bevel: 0.02 }).translate(end * half, FOOT, MIDDLE), 'bottle')),
    ink(crease(slab(length - 0.1, 0.02, depth * 2 - 0.1)).translate(0, TOP, MIDDLE), 'timber', { tone: -0.5 }),
    // Rafters, a ridge beam and battens. The roof hides them when it comes.
    ...[-0.96, -0.32, 0.32, 0.96].map((x) => ink(plate([...underRoof(depth - 0.1, 0.2), ...underRoof(depth - 0.1, 0.29).reverse()], 0.07, { bevel: 0.01 }).rotateY(Math.PI / 2).translate(x, 0, MIDDLE), 'timber', { tone: 0.1 })),
    ink(block(length - thick, 0.12, 0.1, { bevel: 0.015 }).translate(0, roofAt(0) - 0.32, MIDDLE), 'timber', { tone: 0.1 }),
    ...[-1, 1].flatMap((side) => [0.22, 0.42, 0.64].map((z) => {
      const lie = Math.atan2(roofAt(z - 0.05) - roofAt(z + 0.05), 0.1);
      return ink(block(length - thick, 0.045, 0.08, { bevel: 0.008 }).rotateX(side * lie).translate(0, roofAt(z) - 0.2, MIDDLE + side * z), 'timber', { tone: 0.2 });
    })),
    bench(0.86),
  );
}

export function houseFar(): BufferGeometry {
  const { length, front, back, wall } = HOUSE;
  const depth = (front - back) / 2;
  const gable = [[-depth, wall - 0.1], [depth, wall - 0.1], ...underRoof(depth, 0.06, 4)] as Point[];
  return join(
    ink(crease(span([-length / 2, FOOT, back], [length / 2, wall, front])), 'paper', { tone: 0.04 }),
    ink(crease(span([-length / 2 - 0.05, FOOT, back - 0.05], [length / 2 + 0.05, PLINTH, front + 0.05])), 'bottle'),
    ...[-1, 1].map((end) => ink(plate(gable, 0.02, { bevel: 0 }).rotateY((end * Math.PI) / 2).translate(end * (length / 2 - 0.02), 0, MIDDLE), 'paper', { tone: 0.04 })),
    ...WINDOWS.map(({ x, foot, wide, high }) => patch(x, foot + high * 0.46, front + 0.02, wide, high * 0.92)),
    patch(0, 0, 0, 1, 1).scale(DOOR.wide, DOOR.high * 0.9, 1).translate(0, TOP + DOOR.high * 0.45, front + 0.06),
  );
}

/** A board along the edge of a gable, cut in scallops like the awning. */
function bargeboard(): BufferGeometry {
  const half = ROOF.depth / 2;
  const teeth = 14;
  const lower: Point[] = [];
  for (let i = 0; i < teeth; i++) {
    for (const [share, down] of [[0, 0.17], [0.22, 0.225], [0.5, 0.245], [0.78, 0.225]] as const) {
      const z = -half + ((i + share) / teeth) * half * 2;
      lower.push([z, roofAt(z) - down]);
    }
  }
  return ink(plate([...lower, [half, roofAt(half) - 0.17], ...underRoof(half, -0.012, 20)], 0.05, { bevel: 0.01 }), 'bottle', { tone: 0.1 });
}

/** The red that says somebody lives here, on the largest roof on the strip. */
export const stationRoof = (): BufferGeometry => join(
  roof(ROOF).translate(0, EAVES, 0),
  ...[-1, 1].map((end) => bargeboard().rotateY((end * Math.PI) / 2).translate(end * (ROOF.length / 2 - 0.005), 0, 0)),
  // Ridge tiles, sagging with the ridge.
  ...Array.from({ length: 9 }, (_, i) => {
    const u = (i - 4) / 4.5;
    return ink(turned([[0.055, -0.165], [0.075, -0.15], [0.055, 0.165]], 8).rotateZ(Math.PI / 2 + u * 0.09).translate(u * 1.47, roofAt(0) - ROOF.sag * (1 - u * u) + 0.0, 0), 'vermilion', { tone: 0.3 });
  }),
  ...[-0.98, 0.98].map((x) => chimney(x, -0.42, roofAt(-0.42) - 0.15, roofAt(0) + 0.26, 0.25)),
).translate(0, 0, MIDDLE);

export const stationRoofFar = (): BufferGeometry => join(
  roof(ROOF, 'far').translate(0, EAVES, 0),
  ...[-0.98, 0.98].map((x) => ink(crease(slab(0.25, 0.7, 0.25)).translate(x, roofAt(0) - 0.4, -0.42), 'timber')),
).translate(0, 0, MIDDLE);

/** The awning hangs through a little, like cloth that has been rained on. */
function canvas(v: number): Point {
  const { back, front } = AWNING;
  return [back.z + (front.z - back.z) * v, back.y + (front.y - back.y) * v - Math.sin(v * Math.PI) * 0.05];
}
const stripe = (i: number): InkName => (i % 2 === 0 ? 'wheat' : 'paper');

/** The big shape. It reaches out over the platform, towards the train. */
export function awning(): BufferGeometry {
  const { half, stripes, thick, valance, front, back, post } = AWNING;
  const pitch = (half * 2) / stripes;
  const steps = 6;
  // Stripes touch without a side face between them, which would show as a thin dark line.
  const cloth = Array.from({ length: stripes }, (_, i) => {
    const drop: Point[] = [[pitch / 2, 0], [-pitch / 2, 0], [-pitch / 2, -valance], ...arc(0, -valance, pitch / 2, 180, 360, 10).slice(1)];
    const side = (over: 1 | -1) => surface(1, steps, (u, v) => {
      const [z, y] = canvas(over > 0 ? 1 - v : v);
      return [(u - 0.5) * pitch, over > 0 ? y : y - thick, z];
    });
    return join(
      ink(side(1), stripe(i), { tone: 0.06 }),
      ink(side(-1), stripe(i), { tone: -0.1 }),
      ink(sheet(drop).translate(0, front.y, front.z), stripe(i), { tone: 0.06 }),
      ink(sheet(drop).rotateY(Math.PI).translate(0, front.y, front.z - 0.012), stripe(i), { tone: -0.1 }),
    ).translate(-half + (i + 0.5) * pitch, 0, 0);
  });
  const edge = Array.from({ length: steps + 1 }, (_, i) => canvas(i / steps));
  const hem = along([...edge, ...edge.map(([z, y]) => [z, y - thick] as Point).reverse()], 0.02);
  const beam = canvas((post.z - back.z) / (front.z - back.z))[1] - thick;
  const column = (x: number) => ink(turned([
    [0.13, FOOT], [0.13, TOP + 0.13], [0.085, TOP + 0.19], [0.07, TOP + 0.24], [0.085, TOP + 0.27], [0.055, TOP + 0.33], [0.046, beam - 0.36],
    [0.075, beam - 0.33], [0.05, beam - 0.29], [0.06, beam - 0.16], [0.11, beam - 0.1], [0.12, beam - 0.06],
  ], 16).translate(x, 0, post.z), 'bottle');
  /** A quarter ring from the column to the beam. */
  const bracket = (x: number, turn: number, reach: number) => ink(rod(arc(reach, 0, reach, 180, 90, 6).map(([a, b]) => [a, b, 0] as const), 0.022, { bend: true, sides: 6, steps: 8 }).rotateY(turn).translate(x, beam - 0.1 - reach, post.z), 'bottle');
  return join(
    ...cloth,
    ...[-1, 1].map((side) => ink(hem.clone().translate(side * (half - 0.01), 0, 0), 'wheat', { tone: 0.06 })),
    ink(block(half * 2 - 0.1, 0.08, 0.1, { bevel: 0.015 }).translate(0, beam - 0.07, post.z), 'bottle'),
    ink(block(half * 2, 0.06, 0.09, { bevel: 0.015 }).rotateX(-0.6).translate(0, back.y - 0.02, back.z), 'bottle'),
    ...[-1, 1].flatMap((side) => {
      const x = side * post.x;
      const lamp = x - side * 0.44;
      return [
        column(x),
        bracket(x, side > 0 ? Math.PI : 0, 0.4),
        bracket(x, Math.PI / 2, 0.4),
        // The lamps hang from the beam, low enough to shine under the scallops.
        ink(rod([[lamp, beam - 0.06, post.z], [lamp, beam - 0.2, post.z]], 0.014, { sides: 6 }), 'bottle'),
        ink(turned([[0.1, 0], [0.105, 0.02], [0.05, 0.07], [0.03, 0.1], [0, 0.1]], 14).translate(lamp, beam - 0.26, post.z), 'bottle'),
        ink(crease(new SphereGeometry(0.095, 14, 9), Math.PI).translate(lamp, beam - 0.31, post.z), 'glow'),
      ];
    }),
  );
}

export function awningFar(): BufferGeometry {
  const { half, stripes, valance, front, back, post } = AWNING;
  const pitch = (half * 2) / stripes;
  const low = front.y - valance - pitch * 0.3;
  const quad = (x: number, wide: number, up: number, name: InkName) => join(
    ink(surface(1, 1, (u, v) => [x + (u - 0.5) * wide, front.y + (back.y - front.y) * v + up, front.z + (back.z - front.z) * v]), name, { tone: 0.06 }),
    ink(surface(1, 1, (u, v) => [x + (u - 0.5) * wide, low + (front.y - low) * v, front.z + 0.02 + up]), name, { tone: 0.06 }),
  );
  return join(
    quad(0, half * 2, 0, 'paper'),
    ink(surface(1, 1, (u, v) => [(0.5 - u) * half * 2, front.y + (back.y - front.y) * v - 0.05, front.z + (back.z - front.z) * v]), 'wheat', { tone: -0.3 }),
    ...Array.from({ length: 6 }, (_, i) => quad(-half + (i * 2 + 0.5) * pitch, pitch, 0.01, 'wheat')),
    ...[-1, 1].map((side) => ink(crease(slab(0.12, front.y - FOOT, 0.12)).translate(side * post.x, FOOT, post.z), 'bottle')),
  );
}

/** A dial that faces +z, with its hands at five to twelve. */
function dial(radius: number, sides: number): BufferGeometry {
  const hand = (degrees: number, length: number, wide: number, z: number) =>
    ink(plate([[-wide / 2, -0.07], [wide / 2, -0.07], [wide * 0.32, length - wide], [0, length], [-wide * 0.32, length - wide]], 0.014, { bevel: 0 }).rotateZ((-degrees * Math.PI) / 180).translate(0, 0, z), 'plum');
  const unit = join(
    ink(ring(0.47, 0.38, 0.1, sides, 0.025), 'bottle'),
    ink(turned([[0, 0], [0.4, 0]], sides).rotateX(-Math.PI / 2).translate(0, 0, 0.005), 'signal', { tone: 0.35 }),
    ...Array.from({ length: 12 }, (_, i) => {
      const long = i % 3 === 0 ? 0.085 : 0.045;
      return ink(crease(sheet([[-0.01, 0], [0.01, 0], [0.01, 1], [-0.01, 1]])).scale(i % 3 === 0 ? 1.7 : 1, long, 1).translate(0, 0.355 - long, 0.012).rotateZ((i * Math.PI) / 6), 'plum');
    }),
    hand(-6, 0.2, 0.06, 0.02),
    hand(-31, 0.3, 0.045, 0.034),
    ink(turned([[0.03, 0.03], [0.026, 0.05], [0, 0.05]], 10).rotateX(Math.PI / 2), 'plum'),
  );
  return unit.scale(radius / 0.4, radius / 0.4, radius / 0.4);
}

/** At last the time. It is nearly twelve, on the tower for the land and under the awning for the train. */
export function clock(): BufferGeometry {
  const { wide, deep, z, foot, eaves, y, radius, small } = CLOCK;
  const cap = LAND_TOP - 0.02 - eaves;
  const face = dial(radius, 32).translate(0, y, z + deep / 2 + 0.02);
  const beam = canvas((small.z - AWNING.back.z) / (AWNING.front.z - AWNING.back.z))[1] - AWNING.thick - 0.07;
  const hanging = join(
    ...[0, Math.PI].map((turn) => dial(small.radius, 20).translate(0, 0, 0.035).rotateY(turn)),
    ink(turned([[small.radius * 1.12, -0.03], [small.radius * 1.12, 0.03]], 20).rotateX(Math.PI / 2), 'bottle'),
    ink(rod([[0, small.radius, 0], [0, beam - small.y, 0]], 0.018, { sides: 6 }), 'bottle'),
    ink(turned([[0, -0.07], [0.03, -0.045], [0.018, 0], [0, 0]], 8).translate(0, -small.radius * 1.17, 0), 'bottle'),
  ).translate(small.x, small.y, small.z);
  return join(
    ink(block(wide, eaves - foot, deep, { bevel: 0.03 }).translate(0, foot, z), 'paper', { tone: 0.05 }),
    ink(block(wide + 0.12, 0.09, deep + 0.12, { bevel: 0.03 }).translate(0, eaves - 0.06, z), 'bottle'),
    face,
    hanging,
    // A round louvre on each side lets the bell out.
    ...[-1, 1].map((side) => join(
      ink(ring(0.2, 0.15, 0.05, 20, 0.012), 'bottle'),
      ...[-0.09, -0.03, 0.03, 0.09].map((at) => ink(block(0.3 * Math.sqrt(1 - (at / 0.17) ** 2), 0.035, 0.03, { bevel: 0.006 }).rotateX(0.5).translate(0, at - 0.015, 0), 'bottle', { tone: -0.2 })),
    ).rotateY((side * Math.PI) / 2).translate(side * (wide / 2 + 0.008), y + 0.1, z)),
    ink(turned([[0, 0], [0.88, 0], [0.9, 0.03], [0.62, 0.1], [0.36, 0.2], [0.14, 0.33], [0.05, cap - 0.06], [0, cap - 0.06]], 4).rotateY(Math.PI / 4).scale(1, 1, 0.88).translate(0, eaves, z), 'vermilion', { tone: 0.12 }),
    ink(crease(new SphereGeometry(0.04, 10, 8), Math.PI).translate(0, LAND_TOP - 0.045, z), 'glow'),
  );
}

export function clockFar(): BufferGeometry {
  const { wide, deep, z, foot, eaves, y, radius, small } = CLOCK;
  const face = (size: number) => join(
    ink(turned([[0, 0], [size * 1.17, 0]], 8).rotateX(-Math.PI / 2), 'bottle'),
    ink(turned([[0, 0], [size * 0.95, 0]], 8).rotateX(-Math.PI / 2).translate(0, 0, 0.01), 'signal', { tone: 0.35 }),
  );
  return join(
    ink(crease(new BoxGeometry(wide, eaves - foot, deep)).translate(0, (eaves + foot) / 2, z), 'paper', { tone: 0.05 }),
    ink(turned([[0.88, 0], [0.36, 0.2], [0, LAND_TOP - 0.02 - eaves]], 4).rotateY(Math.PI / 4).scale(1, 1, 0.88).translate(0, eaves, z), 'vermilion', { tone: 0.12 }),
    face(radius).translate(0, y, z + deep / 2 + 0.01),
    face(small.radius).translate(small.x, small.y, small.z + 0.05),
  );
}
