/**
 * A dust sheet over a machine. The cloth lies on the machine's own top edge, worked out from its
 * shape, and a few broad folds run from the shoulders down to the hem, so that the outline tells what
 * comes next. The drum and the lamp are under it too. Give it the machine's `build` function.
 */
import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { boundsOf, restMatrices } from '../bounds.ts';
import { ink, join } from '../kit.ts';
import { FITTINGS, RAIL } from '../measures.ts';
import drum from '../peg-drum.model.ts';
import lamp from '../work-lamp.model.ts';
import { STRAPS } from './crane-measures.ts';
import { surface } from './ironwork.ts';
import type { BuildModel, ModelPart } from '../types.ts';

/** The machine's lowest part shows this far under the hem. */
const PEEK = 0.35;
/** How steeply the cloth falls at the ends: metres down for one metre out. */
const STEEP = 10;
/** Air between the machine and the cloth. */
const AIR = 0.14;
/** What is left of it at least, once the cloth has been smoothed. */
const CLEAR = 0.05;
/** Cloth hangs through this far between two high points along the strip, and across it. */
const SAG = { along: 0.55, across: 0.3 } as const;
const GRID = 0.1;
/** The cloth over the front and the back of a machine lies flat over this depth. */
const FLAT = 1.3;
/** Radius of the edge where the top turns into the front. */
const EDGE = 0.2;
const COLUMNS = 56;
/** Where the folds meet the hem, as a share of its width, and how high up each begins. */
const FRONT_FOLDS = [[0.15, 0.1], [0.34, 0.3], [0.63, 0.45], [0.84, 0.02]] as const;
const SIDE_FOLDS = [[0.2, 0.2], [0.5, 0.4], [0.78, 0.12]] as const;
/** Half the width of a fold's dark side at the hem. Broader at the ends, which one mostly sees at a slant. */
const FOLD = { front: 0.3, side: 0.55 } as const;

/** The brass around a strap, seen from above: half its size along the strip and across it, and half the brass. */
const EYELET = { along: 0.18, across: 0.15, thick: 0.07, sides: 16 } as const;
const DOWN = new Vector3(0, -1, 0);

type Point = readonly [x: number, y: number];

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A model under the cloth, and where it is. */
interface Covered {
  parts: readonly ModelPart[];
  at: { x: number; y: number; z: number };
}

/** Goes along every edge of a model at rest, in steps a little shorter than the grid. */
function walk({ parts, at }: Covered, visit: (x: number, y: number, z: number) => void): void {
  const rest = restMatrices(parts).map((matrix) => matrix.premultiply(new Matrix4().makeTranslation(at.x, at.y, at.z)));
  const corner = [new Vector3(), new Vector3(), new Vector3()] as const;
  for (const [n, { geometry }] of parts.entries()) {
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i += 3) {
      for (const [k, to] of corner.entries()) to.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(rest[n]!);
      for (const [k, a] of corner.entries()) {
        const b = corner[(k + 1) % 3]!;
        const steps = Math.ceil(a.distanceTo(b) / GRID) + 1;
        for (let s = 0; s < steps; s++) visit(mix(a.x, b.x, s / steps), mix(a.y, b.y, s / steps), mix(a.z, b.z, s / steps));
      }
    }
  }
}

/** A line stretched over the points from the first to the last. Points must be in order of x. */
function taut(points: readonly Point[]): (x: number) => number {
  const hull: Point[] = [];
  for (const p of points) {
    while (hull.length > 1) {
      const [a, b] = [hull.at(-2)!, hull.at(-1)!];
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) break;
      hull.pop();
    }
    hull.push(p);
  }
  return (x) => {
    const i = hull.findIndex(([hx]) => hx >= x);
    if (i < 0 || x < hull[0]![0]) return -Infinity;
    if (i === 0) return hull[0]![1];
    const [a, b] = [hull[i - 1]!, hull[i]!];
    return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
  };
}

/** Points along a line at equal distances. */
function spaced(points: readonly Point[], count: number): Point[] {
  const way = [0];
  for (let i = 1; i < points.length; i++) way.push(way[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  let i = 1;
  return Array.from({ length: count + 1 }, (_, n) => {
    const at = (n / count) * way.at(-1)!;
    while (i < points.length - 1 && way[i]! < at) i++;
    const t = clamp((at - way[i - 1]!) / (way[i]! - way[i - 1]! || 1));
    return [mix(points[i - 1]![0], points[i]![0], t), mix(points[i - 1]![1], points[i]![1], t)] as const;
  });
}

/** The line of the cloth over one slice of the machine: up from the left hem, over the top, down to the right hem. */
function over(held: readonly Point[], hemline: number): Point[] {
  const tight = taut(held);
  const line: Point[] = [];
  for (let x = held[0]![0] - 2; x <= held.at(-1)![0] + 2; x += 0.02) {
    let y = tight(x) - SAG.along;
    for (const [qx, qy] of held) y = Math.max(y, qy - STEEP * Math.max(0, Math.abs(x - qx) - AIR));
    if (y + AIR > hemline) line.push([x, y + AIR]);
  }
  line.unshift([line[0]![0], hemline]);
  line.push([line.at(-1)![0], hemline]);
  // Cloth has no corners: every point moves towards the middle of its neighbours.
  let points = spaced(line, 240);
  for (let round = 0; round < 40; round++) {
    points = points.map((p, i) => {
      const [a, b] = [points[i - 1], points[i + 1]];
      return a && b ? [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4] : p;
    });
  }
  // Most columns start at the two shoulders, where the line has come halfway round, and fan out from there.
  const flat = (from: number, step: 1 | -1) => {
    let i = from;
    while (i > 0 && i < 240 && Math.abs(points[i + step]![1] - points[i]![1]) > Math.abs(points[i + step]![0] - points[i]![0])) i += step;
    return i;
  };
  const [left, right] = [flat(3, 1), flat(237, -1)];
  const stops: Point[] = [[0, 0], [0.1, Math.max(0, left - 14)], [0.42, left + 14], [0.58, right - 14], [0.9, Math.min(240, right + 14)], [1, 240]];
  return Array.from({ length: COLUMNS + 1 }, (_, i) => {
    const share = i / COLUMNS;
    const s = Math.max(1, stops.findIndex(([end]) => end >= share));
    const at = mix(stops[s - 1]![1], stops[s]![1], (share - stops[s - 1]![0]) / (stops[s]![0] - stops[s - 1]![0]));
    const [a, b] = [points[Math.floor(at)]!, points[Math.min(240, Math.floor(at) + 1)]!];
    return [mix(a[0], b[0], at % 1), mix(a[1], b[1], at % 1)] as const;
  });
}

/** The cloth's line over the machine at any depth. */
function slices(covered: readonly Covered[], { min, max }: Box3, hemline: number, back: number, front: number): (z: number) => Point[] {
  const count = 12;
  const left = min.x;
  const bins = Math.round((max.x - left) / GRID);
  const empty = () => Array.from({ length: count + 1 }, () => new Array<number>(bins + 1).fill(-Infinity));
  const [peaks, tips] = [empty(), empty()];
  for (const model of covered) walk(model, (x, y, z) => {
    const bin = Math.round((x - left) / GRID);
    const sliceAt = (depth: number) => Math.max(0, Math.min(count, Math.round(((depth - back) / (front - back)) * count)));
    // Whatever is close to the front counts as the front as well.
    const end = z > front - FLAT ? count : z < back + FLAT ? 0 : null;
    if (end !== null) peaks[end]![bin] = Math.max(peaks[end]![bin]!, y);
    // One slice more on either side, because the cloth is smoothed below and must stay outside the machine.
    const own = sliceAt(z);
    tips[own]![bin] = Math.max(tips[own]![bin]!, y);
    for (let i = Math.max(1, own - 1); i <= Math.min(count - 1, own + 1); i++) peaks[i]![bin] = Math.max(peaks[i]![bin]!, y);
  });
  let lines: Point[][] = [];
  const spans = Array.from({ length: bins + 1 }, (_, bin) => taut(peaks.flatMap((slice, i) => (slice[bin]! > hemline ? [[i, slice[bin]!] as const] : []))));
  for (let i = 0; i <= count; i++) {
    const held = spans.flatMap((span, bin) => {
      const between = i === 0 || i === count ? 0 : SAG.across;
      const y = Math.max(peaks[i]![bin]!, span(i) - between);
      return y > hemline ? [[left + bin * GRID, y] as const] : [];
    });
    lines.push(over(held, hemline));
  }
  // What is small under the cloth does not show between the two ends, which keep their shape.
  for (let round = 0; round < 3; round++) {
    lines = lines.map((line, i) => {
      const [a, b] = [lines[i - 1], lines[i + 1]];
      return a && b ? line.map((p, k) => [(a[k]![0] + p[0] * 2 + b[k]![0]) / 4, (a[k]![1] + p[1] * 2 + b[k]![1]) / 4]) : line;
    });
  }
  // Smoothing takes a little off the top. Where the machine would prick through, the cloth goes up again.
  lines = lines.map((line, i) => {
    const top = Math.max(...line.map(([, y]) => y));
    const short = Math.max(0, ...line.map(([x, y]) => (y > top - 0.8 ? (tips[i]![Math.round((x - left) / GRID)] ?? -Infinity) + CLEAR - y : 0)));
    return line.map(([x, y]) => [x, y + short * smooth((y - hemline) / (top - hemline))] as const);
  });
  return (z) => {
    const at = clamp((z - back) / (front - back)) * count;
    const [a, b] = [lines[Math.floor(at)]!, lines[Math.min(count, Math.floor(at) + 1)]!];
    return a.map((p, i) => [mix(p[0], b[i]![0], at % 1), mix(p[1], b[i]![1], at % 1)]);
  };
}

/** How deep a point lies in a fold, 0 to 1. Folds are wedges: nothing at the shoulder, widest at the hem. */
function depth(folds: readonly (readonly [at: number, from: number])[], share: number, length: number, low: number, half: number): number {
  let deepest = 0;
  for (const [at, from] of folds) {
    const wide = half * clamp((low - from) / (1 - from));
    if (wide > 0) deepest = Math.max(deepest, clamp(1.5 - (Math.abs(share - at) * length) / wide));
  }
  return deepest;
}

export function drape(build: BuildModel): BufferGeometry {
  const models = [{ model: build(), at: { x: 0, y: 0, z: 0 } }, { model: drum(), at: FITTINGS['peg-drum'] }, { model: lamp(), at: FITTINGS['work-lamp'] }];
  const covered = models.map(({ model, at }) => ({ parts: model.parts, at }));
  const box = models.reduce((all, { model, at }) => all.union(boundsOf(model).clone().translate(new Vector3(at.x, at.y, at.z))), new Box3());
  const hemline = box.min.y + PEEK;
  const [front, back] = [box.max.z + AIR, box.min.z - AIR];
  const lineAt = slices(covered, box, hemline, back, front);
  const half = Math.max(...[0, 0.25, 0.5, 0.75, 1].flatMap((t) => lineAt(mix(back, front, t)).map(([x]) => Math.abs(x))));

  // One cloth: down the front, over the top and down the back. Each row is a depth and a share of the way down.
  const down = [0.12, 0.26, 0.42, 0.6, 0.8, 1];
  const sides = new Set([0, 1]);
  for (const [at] of SIDE_FOLDS) for (const off of [-0.95, -0.6, -0.3, 0, 0.3, 0.6, 0.95]) sides.add(clamp(at + off / (front - back)));
  const rows: { way: number; fall: number; round: number }[] = [
    ...[...down].reverse().map((fall) => ({ way: 1, fall, round: 1 })),
    ...[1, 0.5].map((round) => ({ way: 1, fall: 0, round })),
    ...[...sides].sort((a, b) => b - a).map((way) => ({ way, fall: 0, round: 0 })),
    ...[0.5, 1].map((round) => ({ way: 0, fall: 0, round })),
    ...down.map((fall) => ({ way: 0, fall, round: 1 })),
  ];
  const lines = rows.map(({ way }) => lineAt(mix(back, front, way)));
  const tops = lines.map((line) => Math.max(...line.map(([, y]) => y)));
  const tones: number[] = [];
  const cloth = surface(COLUMNS, rows.length - 1, (u, v) => {
    const [row, column] = [Math.round(v * (rows.length - 1)), Math.round(u * COLUMNS)];
    const { way, fall, round } = rows[row]!;
    const [x0, edge] = lines[row]![column]!;
    const out = round > 0 ? (way === 1 ? 1 : -1) : 0;
    const low = (y: number) => clamp((tops[row]! - 0.5 - y) / (tops[row]! - 0.5 - hemline));
    // The hem is one rectangle, whatever the shape above it.
    const end = Math.sign(u - 0.5);
    const own = Math.abs(lines[row]![end < 0 ? 0 : COLUMNS]![0]);
    const wide = x0 + end * (half - own) * smooth(low(edge)) * smooth(Math.abs(u - 0.5) * 5);
    // The edge between top and front is a quarter of a circle.
    const turn = (round * Math.PI) / 2;
    const shoulder = edge - (out ? EDGE * (1 - Math.cos(turn)) * clamp(edge - hemline) : 0);
    const y = mix(shoulder, hemline, fall);
    const x = mix(wide, mix(-half, half, u), fall);
    const l = low(y);
    let z = mix(back + EDGE, front - EDGE, way) + out * EDGE * Math.sin(turn);
    let fold = 0;
    if (out) {
      fold = depth(FRONT_FOLDS, u, half * 2, l, FOLD.front) * clamp(Math.min(u, 1 - u) * 14);
      z += out * l * (0.3 - 0.28 * fold);
    }
    // Where the line falls steeply, at the two ends, the cloth folds along x.
    const steep = smooth((Math.abs(x) / half - 0.55) / 0.3) * (out ? 1 - fall : 1);
    const pleat = out ? 0 : depth(SIDE_FOLDS, way, front - back, l, FOLD.side) * steep;
    fold = Math.max(fold, pleat);
    tones.push(-0.1 - 0.6 * smooth(fold));
    return [x + Math.sign(x) * l * smooth(Math.abs(x) / half) * (0.22 - 0.28 * pleat), y, z];
  });
  let next = 0;
  return ink(cloth, 'paper', { tone: () => tones[next++]! });
}

/** Brass eyes in the cloth, wherever a strap of the sling goes through. They follow its slope. */
function eyelets(cloth: BufferGeometry): BufferGeometry[] {
  const hung = new Mesh(cloth, new MeshBasicMaterial({ side: DoubleSide }));
  const { along, across, thick, sides } = EYELET;
  return [-RAIL.z, RAIL.z].flatMap((z) => [-STRAPS.apart, STRAPS.apart].flatMap((x) => {
    const around = Array.from({ length: sides }, (_, i) => {
      const angle = (-i / sides) * Math.PI * 2;
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const hit = new Raycaster(new Vector3(x + out.x * along, STRAPS.top + 1, z + out.z * across), DOWN).intersectObject(hung)[0];
      if (!hit) return null;
      const up = hit.face!.normal.clone();
      if (up.y < 0) up.negate();
      return { at: hit.point, up, out: out.projectOnPlane(up).normalize() };
    });
    // The shaker's sheet does not reach back that far.
    if (around.includes(null)) return [];
    const ring = surface(sides, 6, (u, v) => {
      const { at, up, out } = around[Math.round(u * sides) % sides]!;
      const turn = v * Math.PI * 2;
      return at.clone().addScaledVector(out, Math.cos(turn) * thick).addScaledVector(up, Math.sin(turn) * thick).toArray();
    });
    return [ink(ring, 'brass', { tone: 0.12 })];
  }));
}

/** The model of a dust sheet for that machine, with the same origin. */
export const sheeted = (build: BuildModel): BuildModel => () => {
  const cloth = drape(build);
  return { class: 'fixture', parts: [{ name: 'sheet', material: 'solid', geometry: join(cloth, ...eyelets(cloth)) }] };
};
