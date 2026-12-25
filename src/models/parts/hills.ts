/**
 * The hills that the Crimper leaves, and how five of them make a section of land.
 *
 * A hill exists twice. Pressed out of bare paper it has the folds of a fan. Once grass is on
 * it, two fields meet on it at a hedge. Both have the same outline, so it changes its print
 * and not its place.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ink, join } from '../kit.ts';
import { CELL, HILL } from '../measures.ts';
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
}

const SHAPES: readonly HillShape[] = [
  // The big ones at the back make the horizon.
  { length: 2.7, width: 1.9, height: HILL, skew: 0.35, turn: -0.1, curl: 0.4, hedge: 0.18, furrows: true },
  { length: 2.4, width: 1.8, height: HILL * 0.86, skew: -0.3, turn: 0.1, curl: -0.4, hedge: -0.2, furrows: false },
  { length: 2.0, width: 1.5, height: HILL * 0.55, skew: 0.2, turn: 0, curl: 0.5, hedge: 0.0, furrows: false },
  // Middle row.
  { length: 2.4, width: 1.7, height: HILL * 0.6, skew: -0.25, turn: -0.15, curl: 0.45, hedge: 0.22, furrows: true },
  { length: 2.0, width: 1.6, height: HILL * 0.44, skew: 0.25, turn: 0.15, curl: -0.5, hedge: -0.15, furrows: false },
  // Front row: low, so that a passenger sees over it.
  { length: 2.3, width: 1.05, height: HILL * 0.32, skew: 0.2, turn: -0.1, curl: 0.4, hedge: -0.2, furrows: false },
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

/** Lines over the hill, from one side to the other, and steps along each line. */
const GRID = { near: { lines: 18, steps: 6 }, far: { lines: 7, steps: 4 } };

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

/** The folds of bare paper, in metres. Two of them are as long as two cells. */
const FOLD = { width: CELL, height: 0.05 };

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
 * The same hill in bare paper: broad folds, straight across the strip like the lobes of the
 * roller. Every face has one flat tone, because soft spray would look like snow. Hills stand
 * a whole number of folds apart, so the folds run on from one to the next.
 */
function bareHill(shape: HillShape, detail: Detail): BufferGeometry {
  const { length, width } = shape;
  const { steps } = GRID[detail];
  const spot = (x: number, along: number, lift: number): Vector3 => {
    const v = Math.sqrt(Math.max(0, 1 - (x / length) ** 2)) * along;
    const inside = insideAt(shape, x, v);
    return new Vector3(x, risen(shape, inside) + lift * inside ** 0.4, v * width);
  };
  // The middle fold is the same both ways round, because half of all hills are turned.
  const count = Math.ceil(length / FOLD.width - 0.5);
  const pieces: BufferGeometry[] = [];
  for (let i = -count; i <= count; i++) {
    const [from, to] = [i - 0.5, i + 0.5].map((k) => Math.max(-length, Math.min(length, k * FOLD.width))) as [number, number];
    const ridge = (k: number) => (Math.floor(Math.abs(k)) % 2 ? 0 : FOLD.height);
    const positions: number[] = [];
    for (let j = 0; j < steps; j++) {
      const [near, next] = [(j / steps) * 2 - 1, ((j + 1) / steps) * 2 - 1];
      const [a, b, c, d] = [spot(from, near, ridge(i - 0.5)), spot(from, next, ridge(i - 0.5)), spot(to, next, ridge(i + 0.5)), spot(to, near, ridge(i + 0.5))];
      // At both ends of the hill the face comes to a point.
      if (from > -length) positions.push(...[a, b, c].flatMap((p) => p.toArray()));
      if (to < length) positions.push(...[a, c, d].flatMap((p) => p.toArray()));
    }
    const face = new BufferGeometry();
    face.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    // Facing straight up, whichever way it leans, and so it has one tone from end to end.
    face.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, k) => (k % 3 === 1 ? 1 : 0))), 3));
    pieces.push(ink(face, 'paper', { tone: i % 2 ? -0.25 : 0.12 }));
  }
  return join(...pieces);
}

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
