/**
 * The hills that the Crimper leaves, and how five of them make a section of land.
 *
 * A hill exists twice. Pressed out of bare paper it has the folds of a fan. Once grass is on
 * it, two fields meet on it at a hedge. Both have the same outline, so it changes its print
 * and not its place.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ink, join } from '../kit.ts';
import { HILL } from '../measures.ts';
import { hedgeAlong } from './fields.ts';
import type { Detail, Landform, Relief } from './relief.ts';

export interface HillShape {
  /** Half its length along the strip and half its width across, in metres. */
  length: number;
  width: number;
  height: number;
  /** How far the top is pushed over along the strip, so that no two sides are alike. */
  skew: number;
  /** Which way fields and folds run over it, in radians, and how much they curl on the way. */
  turn: number;
  curl: number;
  /** Where the hedge runs, from -1 to 1 across the lines, and whether the field behind it is ploughed. */
  hedge: number;
  furrows: boolean;
  /** The creases of the bare hill: where each lies along the strip and how wide it is, in metres. */
  creases: readonly (readonly [x: number, width: number])[];
  /**
   * The bare hill is dark below this part of its height, where the next hill stands before it. With
   * `between`, only from one crease to another: further out so little would show that it looked like scraps.
   */
  valley?: { height: number; between?: readonly [crease: number, crease: number]; tone?: 'shade' };
}

const SHAPES: readonly HillShape[] = [
  // The big ones at the back make the horizon.
  { length: 2.7, width: 1.9, height: HILL, skew: 0.35, turn: -0.1, curl: 0.4, hedge: 0.18, furrows: true, creases: [[-1.0, 0.24], [0.8, 0.34]], valley: { height: 0.6, between: [0, 1] } },
  { length: 2.4, width: 1.8, height: HILL * 0.86, skew: -0.3, turn: 0.1, curl: -0.4, hedge: -0.2, furrows: false, creases: [[-0.7, 0.32], [0.65, 0.22]], valley: { height: 0.59, between: [0, 1] } },
  { length: 2.0, width: 1.5, height: HILL * 0.55, skew: 0.2, turn: 0, curl: 0.5, hedge: 0.0, furrows: false, creases: [[-0.45, 0.3]], valley: { height: 0.27 } },
  // Middle row.
  { length: 2.4, width: 1.7, height: HILL * 0.6, skew: -0.25, turn: -0.15, curl: 0.45, hedge: 0.22, furrows: true, creases: [[-0.35, 0.3], [1.5, 0.24]], valley: { height: 0.33 } },
  { length: 2.0, width: 1.6, height: HILL * 0.44, skew: 0.25, turn: 0.15, curl: -0.5, hedge: -0.15, furrows: false, creases: [[0.25, 0.32]], valley: { height: 0.32 } },
  // Front row: low, so that a passenger sees over it.
  { length: 2.3, width: 1.05, height: HILL * 0.32, skew: 0.2, turn: -0.1, curl: 0.4, hedge: -0.2, furrows: false, creases: [[0.45, 0.34]], valley: { height: 0.28, tone: 'shade' } },
];

/** Rounded on top and hollow at the foot, so that hills run into each other. */
const ROUNDNESS = 1.35;
/** The foot goes this far into the ground, which hides the join. */
const SUNK = 0.05;

/** 1 at the top of a hill and 0 at its foot. x in metres, v from -1 to 1 across its width. */
function insideAt(shape: HillShape, x: number, v: number): number {
  let u = x / shape.length;
  // The skew depends on the height and the height on the skew. Three rounds settle it.
  for (let i = 0; i < 3; i++) u = (x - shape.skew * Math.max(0, 1 - u * u - v * v)) / shape.length;
  return Math.max(0, 1 - u * u - v * v);
}

/** Metres above flat ground at a spot measured from the hill's middle, or 0 beside it. */
const hillHeight = (shape: HillShape, x: number, z: number): number => Math.max(0, risen(shape, insideAt(shape, x, z / shape.width)));

function risen({ height }: HillShape, inside: number): number {
  return (height + SUNK) * inside ** ROUNDNESS - SUNK;
}

/**
 * Lines over the hill, from one side to the other, and steps along each line, on grass and in folded
 * paper. A face of folded paper that is wider than `piece` is built in pieces, for the sake of the outline.
 */
const GRID = { near: { lines: 18, steps: 6, folded: 12, piece: 0.45 }, far: { lines: 7, steps: 4, folded: 4, piece: 1.1 } };

/**
 * A spot on the hill. `line` from -1 to 1 picks one of the lines that run over it, and
 * `along` from -1 to 1 goes from one end of the line to the other.
 */
function spotOn(shape: HillShape, line: number, along: number, lift = 0): Vector3 {
  const b = Math.sqrt(Math.max(0, 1 - line * line)) * along;
  const inside = Math.max(0, 1 - line * line - b * b);
  const angle = shape.turn + shape.curl * inside;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [u, v] = [c * line - s * b, s * line + c * b];
  return new Vector3(u * shape.length + shape.skew * inside, risen(shape, inside) + lift * inside ** 0.4, v * shape.width);
}

/** The part of a hill between two of its lines. `lift` raises each line, for folds. */
function sheet(shape: HillShape, lines: readonly number[], steps: number, lift: (line: number) => number = () => 0): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const e = 1e-3;
  const at = (line: number, along: number) => spotOn(shape, line, along, lift(line));
  for (const line of lines) {
    for (let j = 0; j <= steps; j++) {
      const along = (j / steps) * 2 - 1;
      // Lines shrink to a point at both sides, where there is no direction left to measure.
      const l = Math.max(-0.985, Math.min(0.985, line));
      const across = at(l + e, along).sub(at(l - e, along));
      const forward = at(l, along + e).sub(at(l, along - e));
      const normal = forward.cross(across).normalize();
      positions.push(...at(line, along).toArray());
      normals.push(...normal.toArray());
    }
  }
  for (let i = 0; i < lines.length - 1; i++) {
    for (let j = 0; j < steps; j++) {
      const a = i * (steps + 1) + j;
      const b = a + steps + 1;
      if (lines[i]! > -0.999) index.push(a, a + 1, b);
      if (lines[i + 1]! < 0.999) index.push(a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Close together at both sides, where the outline bends most. */
const lineAt = (i: number, of: number) => {
  const even = (i / of) * 2 - 1;
  return even * 0.6 + Math.sin((even * Math.PI) / 2) * 0.4;
};

/** The lines from one place to another, both included. */
function linesBetween(from: number, to: number, count: number): number[] {
  const apart = 1.1 / count;
  const between = Array.from({ length: count + 1 }, (_, i) => lineAt(i, count)).filter((l) => l > from + apart && l < to - apart);
  return [from, ...between, to];
}

/**
 * The folds of bare paper, in metres. At a crease the paper steps down by `step`. The last
 * three are tones.
 */
const FOLD = { step: 0.06, swing: 0.13, light: 0.12, shade: -0.25, dark: -0.95 };

/** Darker towards the foot, where the next hill begins. */
const foot = (shape: HillShape) => (at: Vector3) => -0.5 * (1 - Math.max(0, at.y) / shape.height) ** 2;

/** Two fields and the hedge between them. The fields take the two inks of the livery. */
function grassedHill(shape: HillShape, detail: Detail): BufferGeometry {
  const { lines, steps } = GRID[detail];
  const shade = foot(shape);
  const front = linesBetween(-1, shape.hedge, lines);
  const back = linesBetween(shape.hedge, 1, lines);
  const ploughed = shape.furrows && detail === 'near';
  return join(
    ink(sheet(shape, front, steps), 'liveryA', { tone: shade }),
    ink(sheet(shape, back, steps), 'liveryB', { tone: ploughed ? (at) => shade(at) + furrow(shape, back, steps, at) : shade }),
    hedgeAlong((t) => spotOn(shape, shape.hedge, (t * 2 - 1) * 0.94), { bushes: 9, size: 0.115, sides: 9 }, detail),
  );
}

/** Every other line of a ploughed field is darker. */
function furrow(shape: HillShape, lines: readonly number[], steps: number, at: Vector3): number {
  let nearest = 0;
  let best = Infinity;
  for (const [i, line] of lines.entries()) for (let j = 0; j <= steps; j++) {
    const d = spotOn(shape, line, (j / steps) * 2 - 1).distanceToSquared(at);
    if (d < best) { best = d; nearest = i; }
  }
  return nearest % 2 ? -0.36 : 0.08;
}

/**
 * The same hill in bare paper: broad faces with a narrow crease between them. Were both as wide,
 * they would be the stripes of an awning. The valley between two hills is dark, or white hills
 * before white hills would melt into one. Every face has one flat tone, because soft spray would
 * look like snow, and the creases swing a little, because a straight one is an upright line for
 * whoever looks along it.
 */
function bareHill(shape: HillShape, detail: Detail): BufferGeometry {
  const { length, width, creases } = shape;
  const { folded: steps, piece } = GRID[detail];
  const spot = (start: number, along: number, lift: number): Vector3 => {
    const v = Math.sqrt(Math.max(0, 1 - (start / length) ** 2)) * along;
    const x = start + FOLD.swing * Math.sin(Math.PI * along) * (1 - (start / length) ** 2);
    const inside = insideAt(shape, x, v);
    return new Vector3(x, risen(shape, inside) + lift * inside ** 0.4, v * width);
  };
  const { height: deep, between = [-1, creases.length], tone = 'dark' } = shape.valley ?? { height: 0 };
  const lit: number[] = [];
  const shaded: number[] = [];
  const valley: number[] = [];
  const face = (from: number, to: number, high: number, low: number, inLight: boolean, inValley: boolean) => {
    const top = inValley ? deep * shape.height : -SUNK;
    const add = (...corners: Vector3[]) => {
      (inLight ? lit : shaded).push(...fan(cutAt(corners, top, 1)));
      valley.push(...fan(cutAt(corners, top, -1)));
    };
    const count = Math.ceil((to - from) / piece);
    const edge = (i: number) => ({ x: from + ((to - from) * i) / count, lift: high + ((low - high) * i) / count });
    for (let i = 0; i < count; i++) {
      const [left, right] = [edge(i), edge(i + 1)];
      for (let j = 0; j < steps; j++) {
        const [near, next] = [(j / steps) * 2 - 1, ((j + 1) / steps) * 2 - 1];
        const [a, b, c, d] = [spot(left.x, near, left.lift), spot(left.x, next, left.lift), spot(right.x, next, right.lift), spot(right.x, near, right.lift)];
        // At both ends of the hill the face comes to a point.
        if (left.x > -length) add(a, b, c);
        if (right.x < length) add(a, c, d);
      }
    }
  };
  let from = -length;
  for (const [i, [x, wide]] of [...creases, [length, 0] as const].entries()) {
    const within = i > between[0] && i <= between[1];
    face(from, x - wide / 2, 0, i < creases.length ? FOLD.step : 0, true, within);
    if (wide > 0) face(x - wide / 2, x + wide / 2, FOLD.step, 0, false, between[0] < 0);
    from = x + wide / 2;
  }
  return join(flat(lit, FOLD.light), flat(shaded, FOLD.shade), flat(valley, FOLD[tone]));
}

/** Paper in one tone from end to end, because it faces straight up, whichever way it leans. */
function flat(positions: number[], tone: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, k) => (k % 3 === 1 ? 1 : 0))), 3));
  return ink(geometry, 'paper', { tone });
}

/** The part of a triangle above a height (`side` 1) or below it (-1), as the corners of a shape. */
function cutAt(corners: readonly Vector3[], height: number, side: 1 | -1): Vector3[] {
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    const [from, to] = [(a.y - height) * side, (b.y - height) * side];
    const kept = from >= 0 ? [a] : [];
    return from * to < 0 ? [...kept, a.clone().lerp(b, from / (from - to))] : kept;
  });
}

const fan = (corners: readonly Vector3[]): number[] =>
  corners.slice(2).flatMap((c, i) => [corners[0]!, corners[i + 1]!, c].flatMap((p) => p.toArray()));

export const hillOf = (shape: HillShape): Landform => ({
  height: (x, z) => hillHeight(shape, x, z),
  bare: (detail) => bareHill(shape, detail),
  grassed: (detail) => grassedHill(shape, detail),
});

/**
 * One big hill to a section, a saddle on either side of it, and lower ones in front. Every hill
 * keeps to its section, so that a flat one between two others is seen to be flat.
 */
export const hills: Relief = {
  landforms: SHAPES.map(hillOf),
  stands: {
    flat: {
      tree: { squeeze: 1, across: 0, size: 1 },
      // Never at the very back, because trees have to fit behind them.
      house: { squeeze: 0.7, across: 0.4, size: 1 },
      sheep: { squeeze: 1, across: 0, size: 1 },
    },
    // At the back, so that the slope in front stays open and a hanger does not look like a wood.
    raised: {
      tree: { squeeze: 0.62, across: -1, size: 1 },
      // Smaller, or the top of the carriage window would cut off their roofs.
      house: { squeeze: 0.15, across: -1.45, size: 0.8 },
      sheep: { squeeze: 1, across: 0, size: 1 },
    },
  },
  // Next to the sky and next to each other, hills need different inks. Wheat is for the few.
  rises: [
    { cell: 4, across: -0.95, shapes: [0, 1], fields: [['meadow', 'lime'], ['meadow', 'meadow'], ['meadow', 'wheat'], ['lime', 'meadow']] },
    { cell: 0, across: -1.35, shapes: [2], fields: [['lime', 'wheat'], ['wheat', 'lime'], ['lime', 'lime']] },
    { cell: 2, across: 0.4, shapes: [3, 4], fields: [['lime', 'meadow'], ['lime', 'wheat'], ['wheat', 'lime'], ['lime', 'lime']] },
    { cell: 6, across: 0.7, shapes: [4, 3], fields: [['lime', 'meadow'], ['meadow', 'lime'], ['wheat', 'meadow']] },
    { cell: 4, across: 1.75, shapes: [5], fields: [['meadow', 'lime'], ['meadow', 'meadow'], ['lime', 'meadow']] },
  ],
};
