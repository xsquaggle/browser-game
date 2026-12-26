/** Sizes and pieces that the locomotive, the carriage and what stands in them have in common. */
import { CircleGeometry, Path, Shape, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { around, block, crease, ink, join, turned } from '../kit.ts';

/**
 * The train, in metres. Heights are above its origin, which lies under its wheels. While the train
 * is bolted down, that origin hangs `lift` above the rails.
 */
export const TRAIN = {
  lift: 0.16,
  /** From the top of the sleepers to the top of the rails. */
  rail: 0.14,
  /** Middle of the wheels from the middle of the train. The rails lie under them. */
  gauge: 1.12,
  wheel: 0.46,
  /** Middle of the buffers and of the hooks, on every vehicle. */
  buffer: 0.89,
  /** Top of the carriage floor. Everything inside is measured from here. */
  floor: 1.08,
} as const;

/** Heights in the carriage are above its floor. The renderer's CARRIAGE has the same sizes. */
export const CARRIAGE_SIZE = {
  /** From one end platform to the other, and of the closed body between them. */
  length: 13.4,
  /** From the middle to the faces of the buffers. */
  reach: 6.97,
  body: 12.36,
  width: 2.9,
  eaves: 2.55,
  roof: 3.25,
  /** From the middle of the carriage to the middle of each truck. */
  truck: 4.35,
  /** And to each of the rings on the roof that it is lifted by. */
  ring: 3,
  /** And to each saddle, under a carriage that stands on another's roof. They keep clear of the bow. */
  saddles: [-5.4, -3.7, 3.7, 5.4],
  /** The jacks that hold the lowest one up, and how far out they are, under the sills. */
  jacks: { along: [-5.95, -2.35, 2.35, 5.95], aside: 0.96 },
  window: { count: 5, width: 2.02, tall: 1.2, height: 1.66, apart: 2.42 },
  /** Where people sit, on one bench that faces the land. Two to a window. */
  seat: { height: 0.58, z: -0.5, apart: 1.21, count: 10 },
  /** Top of the ledge under the windows, and its middle. The crank stands on it. */
  sill: { height: 0.94, z: -1.2 },
} as const;

/**
 * The cap that the fares drop into, held out of a porthole in the side of the lowest carriage: the middle of its mouth
 * from the middle of that carriage and above its floor, and the porthole from there.
 */
export const TILL = {
  x: -6.45, y: 0.88, z: 2.02, mouth: 0.32,
  porthole: { x: 1.13, y: -0.32, z: CARRIAGE_SIZE.width / 2 - 2.02 },
} as const;

/** From one floor to the next, where carriages stand on top of each other. */
export const STOREY = 3.6;

/** Middles of the windows along the carriage. */
export const windowPlaces: readonly number[] = Array.from(
  { length: CARRIAGE_SIZE.window.count },
  (_, i) => (i - (CARRIAGE_SIZE.window.count - 1) / 2) * CARRIAGE_SIZE.window.apart,
);

/**
 * A window outline: round at the top, nearly square at the bottom. Few points, because every
 * window has several frames. `steps` is the number of pieces in a corner at the top.
 */
function windowPoints(x: number, y: number, width: number, height: number, round: number, steps: number): Vector2[] {
  const [left, bottom, right, top] = [x - width / 2, y - height / 2, x + width / 2, y + height / 2];
  const small = round * 0.4;
  const corner = (cx: number, cy: number, radius: number, from: number, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = from + (i / steps) * (Math.PI / 2);
      return new Vector2(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    });
  return [
    ...corner(right - small, bottom + small, small, -Math.PI / 2, Math.round(steps * 0.4)),
    ...corner(right - round, top - round, round, 0, steps),
    ...corner(left + round, top - round, round, Math.PI / 2, steps),
    ...corner(left + small, bottom + small, small, Math.PI, Math.round(steps * 0.4)),
  ];
}

/** The outline as a hole to cut. */
export function windowPath(x: number, y: number, width: number, height: number, round = 0.3, steps = 5): Path {
  return new Path(windowPoints(x, y, width, height, round, steps).reverse());
}

/** The same outline, filled in. */
export function windowShape(x: number, y: number, width: number, height: number, round = 0.3, steps = 5): Shape {
  return new Shape(windowPoints(x, y, width, height, round, steps));
}

/**
 * A pair of wheels on their axle, turning about z. A brass tyre on a red disc with round holes, so
 * that it is seen to turn.
 */
export function wheelset(radius: number, sides = 32): BufferGeometry {
  const pieces: BufferGeometry[] = [ink(turned([[0.075, -TRAIN.gauge], [0.075, TRAIN.gauge]], 8).rotateX(Math.PI / 2), 'navy')];
  for (const side of [-1, 1]) {
    const place = (piece: BufferGeometry) => piece.rotateX((side * Math.PI) / 2).translate(0, 0, side * TRAIN.gauge);
    pieces.push(
      ink(place(turned([[radius * 0.8, -0.09], [radius + 0.05, -0.09], [radius + 0.05, -0.04], [radius, -0.02], [radius, 0.08], [radius * 0.8, 0.1]], sides)), 'brass'),
      ink(place(turned([[0, -0.05], [radius * 0.82, -0.05], [radius * 0.82, 0.04], [radius * 0.3, 0.02], [radius * 0.24, 0.05]], sides)), 'vermilion'),
      ink(place(turned([[radius * 0.26, 0.02], [radius * 0.26, 0.12], [radius * 0.14, 0.16], [0, 0.16]], 10)), 'brass'),
      ...around(5, () => new CircleGeometry(radius * 0.13, 8).rotateX(-Math.PI / 2).translate(0, 0.041, radius * 0.56)).map((hole) => ink(place(crease(hole)), 'navy')),
    );
  }
  return join(...pieces);
}

/** One round buffer, pointing along x. */
export function buffer(side: 1 | -1): BufferGeometry {
  return join(
    ink(turned([[0.13, 0], [0.13, 0.14], [0.09, 0.16], [0.09, 0.28]], 10).rotateZ((-side * Math.PI) / 2), 'bottle'),
    ink(turned([[0.09, 0.26], [0.2, 0.27], [0.21, 0.3], [0.17, 0.345], [0, 0.36]], 22).rotateZ((-side * Math.PI) / 2), 'brass'),
  );
}

/** A strip of moulding along x, on the face that looks towards `side`. */
export function moulding(length: number, height: number, out: number): BufferGeometry {
  return block(length, height, out, { bevel: Math.min(height, out) * 0.3 });
}

/** The crank and the regulator, one thing: from its axle down to the ledge, out to the rim of its disc, along its arm, and out to the notches. */
export const REGULATOR = { ledge: 0.4, disc: 0.155, arm: 0.3, arc: 0.36 } as const;

/**
 * The way that it goes along the ledge once it is the regulator, on two little rails: from the middle of the window to the
 * post on the right, and out from under the curtain. `z` is counted from where it started, and it ends up at `size`.
 */
export const SLIDE = { x: 1.25, z: 0.22, bend: [0.3, 0.95], size: 0.8 } as const;

/** Where it is on that way, `share` of 0 to 1 along it. On the ledge all the while, though its axle comes down as it shrinks. */
export function slideAt(share: number): { x: number; y: number; z: number; size: number } {
  const x = SLIDE.x * share;
  const size = 1 - (1 - SLIDE.size) * share;
  return { x, y: REGULATOR.ledge * (size - 1), z: slideZ(x), size };
}

/** How far out the rails are at this place, on their bend from the back of the ledge to its edge. */
export function slideZ(x: number): number {
  const [from, to] = SLIDE.bend;
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return SLIDE.z * t * t * (3 - 2 * t);
}
