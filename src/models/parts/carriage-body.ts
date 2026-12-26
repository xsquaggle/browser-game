/**
 * The closed body of a carriage, from outside. The floor is y = 0, the land lies towards -z.
 *
 * What the silhouette says: a long box with a cream loaf for a roof, which hangs over a small open platform at each end.
 * The day train is red. The night carriage comes from the same maker, in other sizes and inks.
 */
import { Path, Shape, TorusGeometry, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { block, crease, curve, ink, join, plate, rod, turned } from '../kit.ts';
import { arch, loafRoof } from './loaf-roof.ts';
import { CARRIAGE_SIZE, TRAIN, buffer, moulding, windowPath, windowPlaces, windowShape } from './train-parts.ts';

/** What one carriage has different from another, in metres and inks. */
export interface Coach {
  /** From one end platform to the other, and of the closed body between them. */
  length: number;
  body: number;
  width: number;
  eaves: number;
  roof: number;
  /** How far the walls at the ends stay below the roof. */
  gap: number;
  window: {
    /** Middles along the carriage. */
    places: readonly number[];
    width: number;
    tall: number;
    /** Its middle above the floor. */
    height: number;
    round: number;
    /** Pieces in the round of a corner. */
    steps: number;
  };
  wall: InkName;
  /** Lifts or lowers the light on the sides, and how much darker they get towards the frame. */
  tone: number;
  shade: number;
  /** Mouldings along the sides: the ink, the height of the foot, how tall, and how far out. */
  lines: readonly (readonly [name: InkName, foot: number, tall: number, out: number])[];
  /** The little window in the door at each end. */
  pane: InkName;
  /** Where vents stand on the roof. */
  vents: readonly number[];
  /** Whether a ladder leads up to the roof, and where the rings are that a crane lifts it by. */
  ladder: boolean;
  ring: number | null;
}

/** The wall is flat down to here, and then curves in towards the frame. */
const WAIST = 0.8;
const DOOR = { width: 0.86, height: 1.98 } as const;

export const DAY_COACH: Coach = {
  length: CARRIAGE_SIZE.length,
  body: CARRIAGE_SIZE.body,
  width: CARRIAGE_SIZE.width,
  eaves: CARRIAGE_SIZE.eaves,
  roof: CARRIAGE_SIZE.roof,
  gap: 0.1,
  window: { places: windowPlaces, width: CARRIAGE_SIZE.window.width, tall: CARRIAGE_SIZE.window.tall, height: CARRIAGE_SIZE.window.height, round: 0.3, steps: 5 },
  wall: 'vermilion',
  tone: 0,
  shade: 0.35,
  lines: [
    ['paper', WAIST - 0.03, 0.11, 0.05],
    ['brass', WAIST - 0.15, 0.045, 0.045],
    ['brass', CARRIAGE_SIZE.eaves - 0.17, 0.06, 0.05],
  ],
  pane: 'pane',
  vents: [-4.4, 0, 4.4],
  ladder: true,
  ring: CARRIAGE_SIZE.ring,
};

/** Below the waist the sides curve in a little, down to under the floor. The end walls follow them. */
const skirtOf = ({ width }: Coach) => curve([[width / 2, WAIST + 0.02], [width / 2, 0.5], [width / 2 - 0.015, 0.2], [width / 2 - 0.05, -0.1]], 3);

function side(coach: Coach, facing: 1 | -1): BufferGeometry[] {
  const { body, width, eaves, window: pane, wall: colour, tone, shade, lines } = coach;
  const half = width / 2;
  const skirt = skirtOf(coach);
  const holes = () => pane.places.map((x) => windowPath(x, pane.height, pane.width, pane.tall, pane.round, pane.steps));
  const wall: [number, number][] = [[-body / 2, WAIST], [body / 2, WAIST], [body / 2, eaves], [-body / 2, eaves]];
  const under = skirt.map(([at, y]) => [at - 0.08, y] as [number, number]).reverse();
  return [
    ink(plate(wall, 0.09, { bevel: 0.01, steps: 5, holes: holes() }).translate(0, 0, facing * (half - 0.045)), colour, { tone }),
    // Drawn as seen from its end, then turned to run along the carriage.
    ink(plate([...skirt, ...under].reverse(), body, { bevel: 0 }).rotateY(facing > 0 ? -Math.PI / 2 : Math.PI / 2), colour, { tone: ({ y }) => tone + Math.min(0, y - 0.5) * shade }),
    ...lines.map(([name, foot, tall, out], i) => ink(moulding(body + (i === 0 ? 0.05 : 0.03), tall, out).translate(0, foot, facing * (half + (i === 0 ? 0.015 : 0.01))), name)),
    ...pane.places.map((x) => ink(
      plate(windowShape(x, pane.height, pane.width + 0.2, pane.tall + 0.2, pane.round + 0.08, pane.steps), 0.07, { bevel: 0.022, steps: 5, holes: [windowPath(x, pane.height, pane.width - 0.02, pane.tall - 0.02, pane.round - 0.01, pane.steps)] }).translate(0, 0, facing * (half + 0.025)),
      'brass',
    )),
  ];
}

/** The end wall with its door, and the platform in front of it. */
function end(coach: Coach, facing: 1 | -1): BufferGeometry[] {
  const { length, body, width, eaves, roof, gap, wall: colour, pane } = coach;
  const half = width / 2;
  const platform = (length - body) / 2;
  const crown = arch(half - 0.02, roof - eaves - gap, 7);
  // Up one side of the doorway, round its arch and down the other. It is open at the threshold.
  const doorway = (grow: number): Vector2[] => {
    const [w, h] = [DOOR.width / 2 + grow, DOOR.height + grow];
    return [new Vector2(-w, 0), ...new Path().absarc(0, h - w, w, Math.PI, 0, true).getPoints(8), new Vector2(w, 0)];
  };
  const low = skirtOf(coach).filter(([, y]) => y > 0.02).reverse().map(([z, y]) => new Vector2(z - 0.02, y));
  const right = [new Vector2(low[0]!.x, 0), ...low, ...crown.map(([z, y]) => new Vector2(z, y + eaves))];
  const left = right.map(({ x, y }) => new Vector2(-x, y)).reverse().slice(1);
  const wall = new Shape([...right, ...left, ...doorway(0)]);
  const at = (piece: BufferGeometry, x: number) => piece.rotateY((facing * Math.PI) / 2).translate(facing * x, 0, 0);
  const deck = body / 2 + platform / 2;
  const rail = deck + platform / 2 - 0.06;
  const aside = half - 0.27;
  const railing = (z: 1 | -1) => [
    ink(rod([[facing * (body / 2 + 0.02), 0.96, z * aside], [facing * (rail - 0.08), 0.96, z * aside], [facing * rail, 0.96, z * (aside - 0.1)], [facing * rail, 0.96, z * 0.5]], 0.045, { bend: true, sides: 6, steps: 9 }), 'brass'),
    ...[[rail, 0.5], [rail, aside - 0.1]].map(([x, across]) => ink(rod([[facing * x!, 0, z * across!], [facing * x!, 0.96, z * across!]], 0.05, { sides: 7 }), 'brass')),
  ];
  return [
    ink(at(plate(wall, 0.12, { bevel: 0.03 }), body / 2 - 0.04), colour),
    ink(at(plate(new Shape([...doorway(-0.01), ...doorway(0.08).reverse()]), 0.05, { bevel: 0.015 }), body / 2 + 0.035), 'brass'),
    ink(at(plate(new Shape(doorway(0.01)), 0.04, { bevel: 0, steps: 8, holes: [windowPath(0, 1.42, 0.5, 0.62, 0.25)] }), body / 2 - 0.06), 'timber'),
    ink(at(plate(windowShape(0, 1.42, 0.52, 0.64, 0.26), 0.02, { bevel: 0 }), body / 2 - 0.07), pane),
    ink(at(plate(windowShape(0, 1.42, 0.6, 0.72, 0.3), 0.05, { bevel: 0.015, holes: [windowPath(0, 1.42, 0.48, 0.6, 0.24)] }), body / 2 - 0.035), 'brass'),
    ink(turned([[0.05, 0], [0.05, 0.03], [0.03, 0.05], [0, 0.055]], 12).rotateZ((-facing * Math.PI) / 2).translate(facing * (body / 2 - 0.04), 0.98, 0.32), 'brass'),
    // The platform: a tray with a cream edge.
    ink(block(platform, 0.14, width - 0.34, { bevel: 0.035 }).translate(facing * deck, -0.14, 0), colour),
    ink(block(0.05, 0.05, width - 0.3, { bevel: 0.015 }).translate(facing * (deck + platform / 2 - 0.01), -0.05, 0), 'paper'),
    ...railing(1),
    ...railing(-1),
  ];
}

/** From the platform at the right-hand end up to the roof. Where carriages are stacked, it leads to the next platform. */
function ladder({ length, width }: Coach): BufferGeometry[] {
  const [x, z, half] = [length / 2 - 0.3, width / 2 + 0.27, 0.23];
  return [
    ...[-half, half].map((side) => ink(rod([[x + side, -0.12, z], [x + side, 3.0, z], [x + side, 3.2, z - 0.1], [x + side, 3.24, z - 0.42]], 0.05, { sides: 7 }), 'brass')),
    ...Array.from({ length: 10 }, (_, i) => ink(rod([[x - half, 0.1 + i * 0.31, z], [x + half, 0.1 + i * 0.31, z]], 0.04, { sides: 6 }), 'brass')),
    ink(block(half * 2 + 0.14, 0.1, 0.5, { bevel: 0.03 }).translate(x, -0.13, z - 0.22), 'vermilion'),
  ];
}

/** Two long sills and what holds them apart, with the buffers. The vents of a roof below fit in between, and the sills hide them. */
export function underframe({ length, width }: Pick<Coach, 'length' | 'width'>): BufferGeometry[] {
  const long = length - 0.14;
  return [
    ...[-1, 1].map((side) => ink(block(long, 0.36, 0.22, { bevel: 0.05 }).translate(0, -0.42, side * (width * 0.37 - 0.11)), 'bottle')),
    ...[-1, 1].map((end) => ink(block(0.2, 0.24, width * 0.74, { bevel: 0.05 }).translate(end * (long / 2 - 0.1), -0.3, 0), 'bottle')),
    ...([-1, 1] as const).flatMap((end) => [-1, 1].map((side) => buffer(end).translate(end * (length / 2 - 0.1), TRAIN.buffer - TRAIN.floor, side * 0.76))),
  ];
}

export function carriageBody(coach: Coach = DAY_COACH): BufferGeometry {
  const { length, width, eaves, roof, vents, ring } = coach;
  const vent = turned([[0.19, -0.06], [0.15, 0.1], [0.27, 0.15], ...curve([[0.27, 0.19], [0.2, 0.27], [0, 0.3]], 2)], 14);
  return join(
    ...side(coach, 1),
    ...side(coach, -1),
    ...end(coach, 1),
    ...end(coach, -1),
    loafRoof({ reach: length / 2 - 0.02, half: width / 2 + 0.17, low: eaves - 0.06, top: roof }),
    ...vents.map((x) => ink(vent.clone().translate(x, roof - 0.02, 0), 'brass')),
    ...(coach.ladder ? ladder(coach) : []),
    // Rings for a crane, which has stacked the carriages and will want them back.
    ...(ring === null ? [] : [-1, 1]).flatMap((side) => [
      ink(block(0.34, 0.1, 0.2, { bevel: 0.03 }).translate(side * ring!, roof - 0.05, 0), 'navy'),
      ink(crease(new TorusGeometry(0.12, 0.035, 6, 14)).translate(side * ring!, roof + 0.15, 0), 'brass'),
    ]),
  );
}
