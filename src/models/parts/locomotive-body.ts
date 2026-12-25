/**
 * Everything of the locomotive that does not move. Its nose points at -x, and y = 0 lies under its wheels.
 *
 * What the silhouette says: a stout red kettle that wears the hats of its passengers. The chimney is a
 * top hat, and the dome behind it a bowler.
 */
import { Path, Shape, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { DRIVE } from '../../techart/drive.ts';
import { block, curve, ink, join, plate, turned } from '../kit.ts';
import { arch, loafRoof } from './loaf-roof.ts';
import { TRAIN, buffer, moulding, windowPath, windowShape } from './train-parts.ts';

/** Sizes that the moving parts need too. */
export const LOCOMOTIVE = {
  /** Half of its length, from buffer to buffer. */
  reach: 5.25,
  driver: { radius: DRIVE.radius, places: [-1.25, 1.55] },
  /** The small axle under the cab, and the middle of the truck under the nose, which is a `carriage-truck`. */
  rear: 4.1,
  truck: -3.98,
  /** Middle of the coupling rods, and of everything that the cylinders move. */
  side: { coupling: 1.36, drive: 1.5 },
  cylinder: { x: -3.5, y: DRIVE.radius, radius: 0.4, length: 1.06 },
  /** What the chains hold it by, on both ends of its rear beam. `z` is where a chain runs. */
  pin: { x: 4.79, y: 0.8, z: 1.6 },
} as const;

const AXIS = 2.62;
const CAB = { from: 2.3, to: 4.1, half: 1.36, eaves: 3.62, roof: 4.3 };
/** Top of the footplate, and how far from the middle of a big wheel it climbs over it. */
const LEVEL = 1.64;
const HILL = DRIVE.radius + 0.24;
/** Where the cream stripe on the cab begins. */
const STRIPE = 2.78;

/** A profile turned around the boiler's axis. Its heights are distances along x, from the nose back. */
function barrel(profile: readonly (readonly [radius: number, x: number])[], sides = 36): BufferGeometry {
  return turned(profile, sides).rotateZ(-Math.PI / 2).translate(0, AXIS, 0);
}

function boiler(): BufferGeometry[] {
  const band = (x: number, radius: number) => ink(barrel([[radius - 0.05, x - 0.09], [radius + 0.03, x - 0.07], [radius + 0.03, x + 0.07], [radius - 0.05, x + 0.09]]), 'brass');
  return [
    ink(barrel(curve([[1.04, -3.05], [1.1, -1.6], [1.08, 0.3], [0.98, 2.4]], 4)), 'vermilion'),
    // The smokebox, and its door: a brass rim round a dark face, like every dial in the works.
    ink(barrel([[0, -4.66], [0.84, -4.66], [0.97, -4.6], [1.04, -4.48], [1.04, -3.06], [0.95, -3.02]]), 'navy', { tone: 0.12 }),
    ink(barrel([[0.64, -4.62], [0.64, -4.74], [0.7, -4.78], [0.8, -4.76], [0.82, -4.62]]), 'brass'),
    ink(barrel(curve([[0, -4.86], [0.3, -4.83], [0.66, -4.7]], 3), 28), 'vermilion'),
    ink(barrel([[0, -4.98], [0.08, -4.97], [0.1, -4.9], [0.1, -4.8]], 12), 'brass'),
    band(-3.0, 1.05),
    band(-0.6, 1.095),
    band(1.55, 1.03),
  ];
}

/** The chimney: brim, crown and band, and a dark hole where a head would go. */
function topHat(): BufferGeometry {
  return join(
    // It stands on a neck, so that the brim is seen from the side.
    ink(turned([[0.5, -0.4], [0.5, 0.02]], 22), 'brass'),
    ink(turned([[0.45, 0], [0.88, -0.02], [0.97, 0.05], [0.92, 0.11], [0.56, 0.12]], 32), 'navy'),
    ink(turned(curve([[0.55, 0.08], [0.53, 0.42], [0.6, 0.85], [0.78, 1.18]], 4), 32), 'navy'),
    ink(turned([[0.78, 1.18], [0.72, 1.23], [0.6, 1.22], [0.54, 1.0], [0, 0.98]], 32), 'navy'),
    ink(turned([[0.5, 0.11], [0.6, 0.13], [0.58, 0.36], [0.5, 0.37]], 32), 'paper'),
  );
}

function bowler(): BufferGeometry {
  return join(
    ink(turned([[0.36, 0.02], [0.6, 0.02], [0.68, 0.08], [0.7, 0.15], [0.62, 0.12], [0.44, 0.1]], 26), 'brass'),
    ink(turned(curve([[0.47, 0.08], [0.48, 0.28], [0.36, 0.55], [0, 0.66]], 5), 26), 'brass'),
    ink(turned([[0.44, 0.1], [0.5, 0.11], [0.5, 0.22], [0.44, 0.24]], 26), 'navy'),
  );
}

/** One plate from the nose to the back. It climbs over the two big wheels like the land over its hills. */
function footplate(): BufferGeometry {
  const { radius, places } = LOCOMOTIVE.driver;
  const height = (x: number) => {
    const over = Math.max(...places.map((at) => HILL ** 2 - (x - at) ** 2));
    const level = x > places[0]! && x < places[1]! ? 2.06 : LEVEL;
    const hill = over > 0 ? radius + Math.sqrt(over) : 0;
    // The larger of the two, with a soft fold where they meet.
    return Math.log(Math.exp(level * 14) + Math.exp(hill * 14)) / 14;
  };
  const from = places[0]! - HILL;
  const to = places[1]! + HILL;
  // As many points on the steep sides of a hill as on its top.
  const line = new Path().setFromPoints([new Vector2(-5.0, LEVEL), ...Array.from({ length: 400 }, (_, i) => {
    const x = from + ((to - from) * i) / 399;
    return new Vector2(x, height(x));
  }), new Vector2(5.12, LEVEL)]).getSpacedPoints(39);
  // `below` is measured square to the plate, so that it is as thick on a slope as on the level.
  const lowered = (below: number) => line.map(({ x, y }, i) => {
    const before = line[Math.max(0, i - 1)]!, after = line[Math.min(line.length - 1, i + 1)]!;
    const long = Math.hypot(after.x - before.x, after.y - before.y);
    return [x + (below * (after.y - before.y)) / long, y - (below * (after.x - before.x)) / long] as [number, number];
  });
  const between = (above: number, below: number) => [...lowered(below), ...lowered(above).reverse()];
  return join(
    ink(plate(between(0, 0.13), 3.0, { bevel: 0.03 }), 'bottle', { tone: 0.1 }),
    ...[-1, 1].map((side) => ink(plate(between(-0.015, 0.075), 0.06, { bevel: 0.015 }).translate(0, 0, side * 1.52), 'brass')),
  );
}

function cab(): BufferGeometry[] {
  const { from, to, half, eaves, roof } = CAB;
  const middle = (from + to) / 2;
  const long = to - from;
  const crown = arch(half, roof - eaves - 0.08, 7);
  // Seen along the train. Where the boiler comes in, the front is cut off low.
  const across = (low: number) => {
    const right = [new Vector2(half, low), ...crown.map(([z, y]) => new Vector2(z, y + eaves))];
    return new Shape([...right, ...right.map(({ x, y }) => new Vector2(-x, y)).reverse().slice(1)]);
  };
  const wall = (shape: Shape, x: number, holes = [windowPath(-0.9, 3.36, 0.44, 0.6, 0.22), windowPath(0.9, 3.36, 0.44, 0.6, 0.22)]) =>
    ink(plate(shape, 0.1, { bevel: 0.02, steps: 4, holes }).rotateY(Math.PI / 2).translate(x, 0, 0), 'vermilion');
  // Over the rear wheel the cab ends where the footplate does, so that the whole wheel shows.
  const { radius, places } = LOCOMOTIVE.driver;
  const over = (x: number) => radius + Math.sqrt(Math.max(0, HILL ** 2 - (x - places[1]!) ** 2));
  const behind = places[1]! + Math.sqrt(HILL ** 2 - (LEVEL - radius) ** 2);
  const edge = Array.from({ length: 9 }, (_, i): [number, number] => {
    const x = from + ((behind - from) * i) / 8;
    return [x, over(x) - 0.08];
  });
  return [
    ...[-1, 1].flatMap((side) => {
      const sheet: [number, number][] = [...edge, [to, LEVEL - 0.08], [to, eaves + 0.06], [from, eaves + 0.06]];
      return [
        ink(plate(sheet, 0.1, { bevel: 0.02, steps: 5, holes: [windowPath(middle, 3.04, 1.2, 0.98, 0.34)] }).translate(0, 0, side * half), 'vermilion'),
        ink(plate(windowShape(middle, 3.04, 1.38, 1.16, 0.42), 0.08, { bevel: 0.022, steps: 5, holes: [windowPath(middle, 3.04, 1.18, 0.96, 0.33)] }).translate(0, 0, side * (half + 0.06)), 'brass'),
        ink(moulding(to - STRIPE, 0.11, 0.05).translate((to + STRIPE) / 2, 2.18, side * (half + 0.055)), 'paper'),
      ];
    }),
    wall(across(over(from) - 0.08), from + 0.05),
    wall(across(LEVEL - 0.08), to - 0.05),
    ink(block(to - behind, 0.08, half * 2, { bevel: 0.02 }).translate((to + behind) / 2, LEVEL, 0), 'plum'),
    loafRoof({ reach: long / 2 + 0.34, half: half + 0.2, low: eaves - 0.04, top: roof + 0.04, straight: 0.55 }).translate(middle, 0, 0),
  ];
}

/** Behind the cab: a red bin with a cream lip, heaped with coal. */
function bunker(): BufferGeometry[] {
  const [from, to] = [CAB.to - 0.02, 5.08];
  const middle = (from + to) / 2;
  const lumps: [number, number, number, number, number][] = [[4.4, 2.6, -0.7, 0.48, 0.3], [4.5, 2.7, 0.1, 0.56, 1.1], [4.4, 2.6, 0.78, 0.46, 2.0], [4.8, 2.55, -0.35, 0.42, 0.7], [4.78, 2.55, 0.5, 0.44, 1.6]];
  return [
    ink(block(to - from, 1.08, CAB.half * 2, { bevel: 0.09 }).translate(middle, 1.62, 0), 'vermilion'),
    ink(block(to - from + 0.06, 0.1, CAB.half * 2 + 0.08, { bevel: 0.035 }).translate(middle, 2.68, 0), 'paper'),
    ...lumps.map(([x, y, z, size, turn]) => ink(block(size, size * 0.8, size, { bevel: size * 0.24 }).rotateZ(0.3).rotateY(turn).translate(x, y, z), 'navy', { tone: 0.1 })),
  ];
}

/** What it all stands on, and the cylinders. */
function underframe(): BufferGeometry[] {
  const { cylinder, side, reach } = LOCOMOTIVE;
  const beam = reach - 0.36;
  return [
    ink(block(7.9, 0.5, 1.7, { bevel: 0.06 }).translate(1.05, 1.22, 0), 'bottle'),
    ink(block(1.7, 1.0, 1.9, { bevel: 0.08, taper: [0.7, 0.62] }).translate(cylinder.x, 1.0, 0), 'bottle'),
    // What the small axle under the cab hangs from.
    ...[-1, 1].flatMap((z) => [
      ink(block(0.7, 0.8, 0.1, { bevel: 0.03, taper: [1.5, 1] }).translate(LOCOMOTIVE.rear, 0.6 - 0.24, z * (TRAIN.gauge + 0.2)), 'bottle', { tone: 0.1 }),
      ink(block(0.22, 0.24, 0.12, { bevel: 0.04 }).translate(LOCOMOTIVE.rear, TRAIN.wheel - 0.12, z * (TRAIN.gauge + 0.25)), 'brass'),
    ]),
    // Low down it is narrow, because the wheels of the truck turn behind its ends.
    ink(block(0.2, 0.5, 2.9, { bevel: 0.05 }).translate(-beam + 0.1, 1.02, 0), 'vermilion'),
    ink(block(0.2, 0.46, 1.9, { bevel: 0.05 }).translate(-beam + 0.1, 0.64, 0), 'vermilion'),
    ink(block(0.2, 0.76, 2.7, { bevel: 0.05 }).translate(beam - 0.1, 0.68, 0), 'bottle'),
    // Pins at its sides, for the chains that hold it.
    ...[-1, 1].map((side) => ink(turned([[0.045, 0], [0.045, 0.34], [0.085, 0.35], [0.085, 0.39], [0, 0.4]], 8).rotateX((side * Math.PI) / 2).translate(LOCOMOTIVE.pin.x, LOCOMOTIVE.pin.y, side * 1.35), 'brass')),
    ...([-1, 1] as const).flatMap((end) => [-1, 1].map((z) => buffer(end).translate(end * (beam - 0.02), TRAIN.buffer, z * 0.76))),
    ...[-1, 1].flatMap((z) => {
      const place = (piece: BufferGeometry) => piece.rotateZ(Math.PI / 2).translate(cylinder.x + cylinder.length / 2, cylinder.y, z * side.drive);
      const { radius: r, length: l } = cylinder;
      return [
        ink(place(turned([[0, 0.02], [r * 0.8, 0.02], [r * 0.8, 0.1], [r, 0.12], [r, l - 0.12], [r * 0.8, l - 0.1], [r * 0.8, l - 0.02], [0, l - 0.02]], 22)), 'vermilion'),
        ink(place(turned([[r * 0.7, 0], [r * 1.07, 0.02], [r * 1.07, 0.12], [r * 0.9, 0.14]], 22)), 'brass'),
        ink(place(turned([[r * 0.9, l - 0.14], [r * 1.07, l - 0.12], [r * 1.07, l - 0.02], [r * 0.7, l], [0, l + 0.03]], 22)), 'brass'),
        // The bars that the crosshead slides between, and a clasp round their far end.
        ...[-0.3, 0.3].map((y) => ink(block(1.7, 0.08, 0.14, { bevel: 0.02 }).translate(-2.15, cylinder.y + y - 0.04, z * side.drive), 'brass')),
        ...[-0.3, 0.3].map((y) => ink(block(0.16, 0.16, 0.2, { bevel: 0.03 }).translate(-1.28, cylinder.y + y - 0.08, z * side.drive), 'bottle')),
        ink(block(0.12, 0.72, 0.06, { bevel: 0.02 }).translate(-1.28, cylinder.y - 0.36, z * (side.drive + 0.11)), 'bottle'),
      ];
    }),
  ];
}

export function locomotiveBody(): BufferGeometry {
  return join(
    ...boiler(),
    topHat().rotateZ(0.05).translate(-3.78, AXIS + 1.16, 0),
    bowler().scale(1.12, 1.12, 1.12).translate(0.35, AXIS + 1.05, 0),
    footplate(),
    ...cab(),
    ...bunker(),
    ...underframe(),
    // A lantern on the front beam.
    ink(block(0.16, 0.12, 0.2, { bevel: 0.03 }).translate(-4.86, 1.62, 0), 'navy'),
    ink(turned([[0, 0], [0.16, 0.02], [0.2, 0.1], [0.2, 0.3], [0.25, 0.34], [0.25, 0.4], [0.19, 0.4]], 18).rotateZ(Math.PI / 2).translate(-4.68, 1.95, 0), 'brass'),
    ink(turned([[0.2, 0], [0.14, 0.05], [0, 0.07]], 18).rotateZ(Math.PI / 2).translate(-5.06, 1.95, 0), 'bulb'),
  );
}
