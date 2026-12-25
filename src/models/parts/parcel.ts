/**
 * What is left on second-hand wrapping paper: the string that held a parcel, and a stamp with its
 * postmark. The paper was printed flat and folded later, so all of it bends with the folds.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { ink } from '../kit.ts';
import { fan } from './cutting.ts';

type Point = readonly [x: number, y: number];

/** Convex patches in one ink, seen from the front, in metres. */
export interface Mark {
  ink: InkName;
  tone: number;
  patches: readonly (readonly Point[])[];
  /** A string goes round to the back as well. */
  around?: true;
}

/** Marks lie so far before the paper and before each other. All in one direction, or they would part at the folds. */
const LIFT = 0.03;
/** Faces steeper than this towards the front would smear whatever is on them. */
const EDGE_ON = 0.12;

/** Puts marks on folded paper. `corners` are those of its triangles. Later marks cover earlier ones. */
export function printOn(corners: readonly Vector3[], marks: readonly Mark[]): BufferGeometry[] {
  return marks.map(({ ink: name, tone, patches, around }, layer) => {
    const positions: number[] = [];
    const normals: number[] = [];
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = [corners[i]!, corners[i + 1]!, corners[i + 2]!];
      const facing = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (Math.abs(facing.z) < EDGE_ON || (facing.z < 0 && !around)) continue;
      // Counterclockwise as seen from the front, like the patches.
      const face = facing.z > 0 ? [a, b, c] : [a, c, b];
      const lift = LIFT * (layer + 1) * Math.sign(facing.z);
      const onFace = ([x, y]: Point) => new Vector3(x, y, lift + a.z - ((x - a.x) * facing.x + (y - a.y) * facing.y) / facing.z);
      for (const patch of patches) {
        const kept = face.reduce<readonly Point[]>((rest, corner, k) => leftOf(rest, corner, face[(k + 1) % 3]!), patch);
        if (kept.length < 3) continue;
        const added = fan((facing.z > 0 ? kept : kept.toReversed()).map(onFace));
        positions.push(...added);
        // Folds in bare paper have their light from the tone alone.
        for (let k = 0; k < added.length; k += 3) normals.push(0, 1, 0);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    return ink(geometry, name, { tone });
  });
}

/** The part of a patch to the left of the line from `a` to `b`. */
function leftOf(patch: readonly Point[], a: { x: number; y: number }, b: { x: number; y: number }): readonly Point[] {
  const side = ([x, y]: Point) => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
  return patch.flatMap((p, i) => {
    const q = patch[(i + 1) % patch.length]!;
    const [from, to] = [side(p), side(q)];
    const kept = from >= 0 ? [p] : [];
    const t = from / (from - to);
    return from * to < 0 ? [...kept, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const] : kept;
  });
}

/** A line of an even width, piece by piece. */
function stroke(points: readonly Point[], width: number): Point[][] {
  return points.slice(1).map((b, i) => {
    const a = points[i]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [x, y] = [((b[0] - a[0]) / length) * width * 0.5, ((b[1] - a[1]) / length) * width * 0.5];
    // Each piece goes on a little under the next one, so that a bend has no gap.
    return [[a[0] - x + y, a[1] - y - x], [b[0] + x + y, b[1] + y - x], [b[0] + x - y, b[1] + y + x], [a[0] - x - y, a[1] - y + x]];
  });
}

const round = ([x, y]: Point, radius: number, sides: number): Point[] =>
  Array.from({ length: sides }, (_, i) => [x + radius * Math.cos((i / sides) * Math.PI * 2), y + radius * Math.sin((i / sides) * Math.PI * 2)]);

const closed = (points: readonly Point[]): Point[] => [...points, points[0]!];

const placed = (patches: readonly (readonly Point[])[], [x, y]: Point, turn: number): Point[][] =>
  patches.map((patch) => patch.map(([u, v]) => [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]));

const box = (left: number, bottom: number, right: number, top: number): Point[] => [[left, bottom], [right, bottom], [right, top], [left, top]];

/** A string over the ridge and one around, tied in a bow where they cross. */
export function string([x, y]: Point): Mark[] {
  const thick = 0.075;
  const loop = (side: 1 | -1, tilt: number): Point[] =>
    ([[0, 0], [0.22, 0.27], [0.4, 0.36], [0.56, 0.35], [0.64, 0.23], [0.6, 0.09], [0.45, 0], [0.24, -0.02], [0, 0]] as const).map(([u, v]) => [side * u, v + tilt * u]);
  const bow = [
    ...stroke(loop(1, 0.12), thick), ...stroke(loop(-1, 0), thick),
    ...stroke([[0, 0], [0.1, -0.2], [0.24, -0.34], [0.42, -0.42]], thick), ...stroke([[0, 0], [-0.16, -0.18], [-0.24, -0.34], [-0.26, -0.54]], thick),
    round([0, 0], 0.11, 8),
  ];
  return [
    { ink: 'paper', tone: 0, around: true, patches: [
      ...stroke([[x + 0.06, y + 3], [x, y], [x - 0.05, y - 3]], thick),
      ...stroke([[x - 3, y - 0.2], [x, y], [x + 3, y - 0.12]], thick),
    ] },
    { ink: 'paper', tone: 0, patches: placed(bow, [x, y], 0) },
  ];
}

/** A stamp with a mountain on it, stuck on askew, and a postmark that has missed half of it. */
export function stamp(at: Point, turn: number): Mark[] {
  const [wide, high, rim, tooth] = [0.48, 0.58, 0.1, 0.07];
  const teeth = (length: number, edge: (along: number) => Point[]) => {
    const count = Math.round(length / tooth);
    return Array.from({ length: count }, (_, i) => edge(((i + 0.5) / count) * length * 2 - length));
  };
  const half = tooth / 2;
  const mark = [
    ...stroke(closed(round([-0.5, -0.5], 0.36, 16)), 0.05),
    ...stroke(closed(round([-0.5, -0.5], 0.21, 12)), 0.045),
    ...[0.18, 0, -0.18].flatMap((v) => stroke([0, 1, 2, 3, 4, 5].map((i) => [-0.94 - i * 0.13, -0.5 + v + (i % 2 ? 0.05 : -0.03)] as const), 0.05)),
  ];
  const patches: [InkName, number, Point[][]][] = [
    ['paper', 0, [
      box(-wide, -high, wide, high),
      ...teeth(high, (v) => box(-wide - half, v - half, wide + half, v + half)),
      ...teeth(wide, (u) => box(u - half, -high - half, u + half, high + half)),
    ]],
    ['bottle', -0.2, [box(-wide + rim, -high + rim, wide - rim, high - rim)]],
    ['paper', 0, [[[-0.3, -0.36], [0.32, -0.36], [0.08, 0.16]], round([-0.17, 0.27], 0.1, 10)]],
    ['plum', -0.95, mark],
  ];
  return patches.map(([name, tone, shapes]) => ({ ink: name, tone, patches: placed(shapes, at, turn) }));
}
