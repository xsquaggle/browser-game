/**
 * What the mountain strip raises where the main one has hills: ranges of a few flat faces with
 * crisp ridges, woods at the foot and snow on top. No two outlines are alike, so passengers
 * can tell when the same peak comes round again.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { InkName } from '../../techart/style/inks.ts';
import { ink, join } from '../kit.ts';
import { hillOf } from './hills.ts';
import type { HillShape } from './hills.ts';
import { printOn, stamp, string } from './parcel.ts';
import type { Mark } from './parcel.ts';
import type { Landform, Relief } from './relief.ts';

/**
 * One corner of the crest and a line that runs down from it. x and height say where it is, foot
 * where its line reaches the ground, and reach how far to the front that is. Spurs reach far
 * and gullies do not, and between the two the faces turn to the light and away from it. From a
 * summit several lines fan out.
 */
type Corner = readonly [x: number, height: number, foot: number, reach: number];

interface Range {
  /** From left to right. Both ends lie low at the edges of the section, where the next range joins on. */
  crest: readonly Corner[];
  /** Hollow slopes above 1, full ones below. */
  hollow: number;
  /** What is left of the parcel on the bare paper. Two ranges have some, three sections apart, so that one sees one at a time. */
  parcel?: readonly Mark[];
}

const SUNK = 0.06;
/** Metres above flat ground. Woods climb the gullies and snow slides down them, so both edges run in a zigzag. */
const WOODS = { spur: 0.3, gully: 0.62 };
const SNOW = { spur: 2.15, gully: 1.6 };
/** Lines that reach further than this are spurs. */
const SPUR = 1.2;

/** Tall and low ones in turn, and as many as go evenly into the 36 sections of the strip. */
const RANGES: readonly Range[] = [
  // The Horn, which leans back and hooks.
  { hollow: 1.2, parcel: stamp([0.28, 1.8], 0.12), crest: [
    [-2.15, 0.9, -2.45, 1.0], [-1.15, 1.5, -1.7, 0.95], [-1.15, 1.5, -1.1, 1.5], [-0.15, 2.3, -0.55, 1.0],
    [0.6, 3.35, 0.0, 1.6], [0.6, 3.35, 0.75, 1.0], [0.68, 2.45, 1.35, 1.45], [1.15, 1.5, 1.75, 1.0], [2.15, 0.95, 2.45, 1.1],
  ] },
  // The Cradle, two low knees with a dip between them.
  { hollow: 1.05, crest: [
    [-2.15, 0.95, -2.45, 1.0], [-1.0, 1.95, -1.65, 0.95], [-1.0, 1.95, -1.15, 1.55], [-1.0, 1.95, -0.6, 0.9], [-0.2, 1.35, -0.15, 1.3],
    [0.8, 1.7, 0.3, 0.9], [0.8, 1.7, 0.8, 1.5], [0.8, 1.7, 1.4, 0.9], [2.15, 1.0, 2.45, 1.1],
  ] },
  // The Twins, a tall one and a short one shoulder to shoulder.
  { hollow: 1.15, crest: [
    [-2.15, 1.0, -2.45, 1.0], [-0.7, 2.9, -1.6, 1.5], [-0.7, 2.9, -0.95, 1.0], [-0.7, 2.9, -0.2, 1.6], [0.2, 1.7, 0.35, 0.9],
    [0.95, 2.25, 0.85, 1.5], [0.95, 2.25, 1.35, 1.0], [0.95, 2.25, 1.85, 1.4], [2.15, 0.95, 2.45, 1.0],
  ] },
  // The Loaf, broad, round and full.
  { hollow: 0.9, parcel: string([0.05, 1.6]), crest: [
    [-2.15, 0.9, -2.45, 1.1], [-1.15, 1.95, -1.6, 0.95], [-0.55, 2.55, -1.1, 1.5],
    [0.0, 2.7, -0.4, 0.95], [0.0, 2.7, 0.15, 1.6], [0.0, 2.7, 0.7, 0.95], [0.65, 2.45, 1.2, 1.5], [1.25, 1.7, 1.75, 0.95], [2.15, 1.0, 2.45, 1.1],
  ] },
  // The Needle, thin and by far the highest.
  { hollow: 1.25, crest: [
    [-2.15, 1.05, -2.45, 1.1], [-1.0, 1.4, -1.5, 1.5], [-1.0, 1.4, -1.0, 0.9], [-0.45, 2.2, -0.75, 1.4],
    [-0.2, 3.4, -0.2, 1.0], [-0.2, 3.4, 0.45, 1.6], [0.15, 2.1, 0.8, 0.95], [0.9, 1.55, 1.35, 1.5], [2.15, 0.9, 2.45, 1.0],
  ] },
  // The Anvil, a long blunt crest that is a little higher at its beak.
  { hollow: 1, crest: [
    [-2.15, 0.95, -2.45, 1.0], [-1.2, 2.2, -1.75, 1.5], [-1.2, 2.2, -1.0, 0.95], [-0.7, 2.45, -0.35, 1.55],
    [0.25, 2.25, 0.3, 1.0], [0.95, 2.65, 0.85, 1.6], [0.95, 2.65, 1.35, 0.95], [1.15, 1.9, 1.75, 1.45], [2.15, 0.9, 2.45, 1.0],
  ] },
];

/** Rounded hills in front of the peaks, or it would all be spikes. */
const FOOTHILLS: readonly HillShape[] = [
  { length: 1.95, width: 0.95, height: 0.8, skew: 0.3, turn: -0.1, curl: 0.5, hedge: 0.15, furrows: false, creases: [[-0.6, 0.2], [0.7, 0.3]] },
  { length: 1.75, width: 0.9, height: 0.58, skew: -0.2, turn: 0.15, curl: -0.5, hedge: -0.2, furrows: false, creases: [[-0.15, 0.26], [0.95, 0.18]] },
];

/** Tones of the two sides of a fold in blank paper. One step darker than the hills, which stand in front. */
const FOLD = { left: -0.25, right: -0.95 };
/**
 * Old paper is rubbed white where a fold stands out: along the spurs, on both sides of each. Metres from
 * the fold, from the foot of a mountain to its top, uneven as such wear is.
 */
const WEAR = [0, 0.02, 0.05, 0.03, 0.075, 0.11];

type Band = 'woods' | 'rock' | 'snow';
const INKS: Record<Band, 'liveryA' | 'liveryB' | InkName> = { woods: 'liveryB', rock: 'liveryA', snow: 'paper' };

function range({ crest, hollow, parcel = [] }: Range, blank: boolean): BufferGeometry {
  // All around: along the front from left to right, and back again behind.
  const lines = [...crest, ...crest.map(([x, height, foot, reach]): Corner => [x, height, foot, -reach]).reverse()];
  const at = ([x, height, foot, reach]: Corner, y: number): Vector3 => {
    const up = y / height;
    const out = (1 - up) ** hollow;
    return new Vector3(x + (foot - x) * out, y - SUNK * (1 - up), reach * out);
  };
  const pieces: BufferGeometry[] = [];
  /** All faces, before anything is rubbed off. */
  const corners: number[] = [];
  for (const [i, a] of lines.entries()) {
    const b = lines[(i + 1) % lines.length]!;
    const level = (line: Corner, band: Band | 'top') => {
      const kind = Math.abs(line[3]) > SPUR ? 'spur' : 'gully';
      const y = { woods: 0, rock: WOODS[kind], snow: SNOW[kind], top: Infinity }[band];
      return Math.min(y, line[1]);
    };
    const facing = at(b, 0).sub(at(a, 0)).cross(at(a, a[1] * 0.8).sub(at(a, 0))).normalize();
    const band = (name: Band, end: Band | 'top', steps: number) => {
      const positions: number[] = [];
      const rubbed: number[] = [];
      const on = (line: Corner, step: number) => at(line, level(line, name) + ((level(line, end) - level(line, name)) * step) / steps);
      for (let step = 0; step < steps; step++) {
        const [p, q, r, s] = [on(a, step), on(b, step), on(b, step + 1), on(a, step + 1)];
        const wear = (line: Corner, from: Vector3, to: Vector3, up: number) => {
          const wide = blank && Math.abs(line[3]) > SPUR ? WEAR[done + up]! : 0;
          return from.clone().lerp(to, Math.min(0.5, wide / Math.max(from.distanceTo(to), 1e-6)));
        };
        const [p2, s2] = [wear(a, p, q, step), wear(a, s, r, step + 1)];
        const [q2, r2] = [wear(b, q, p, step), wear(b, r, s, step + 1)];
        addQuad(corners, p, q, r, s);
        addQuad(positions, p2, q2, r2, s2);
        addQuad(rubbed, p, p2, s2, s);
        addQuad(rubbed, q2, q, r, r2);
      }
      done += steps;
      // One tone to a face. In blank paper it only depends on the side to which the face leans.
      const normal = blank ? UP : facing;
      const fold = facing.x < 0 ? FOLD.left : FOLD.right;
      if (positions.length > 0) pieces.push(ink(flatPiece(positions, normal), blank ? 'liveryA' : INKS[name], { tone: blank ? fold : name === 'snow' ? 0.12 : 0 }));
      if (rubbed.length > 0) pieces.push(ink(flatPiece(rubbed, normal), 'liveryB'));
    };
    let done = 0;
    band('woods', 'rock', 1);
    band('rock', 'snow', 2);
    band('snow', 'top', 2);
  }
  if (blank) pieces.push(...printOn(Array.from({ length: corners.length / 3 }, (_, i) => new Vector3().fromArray(corners, i * 3)), parcel));
  return join(...pieces);
}

const UP = new Vector3(0, 1, 0);

/** Where lines meet in one corner of the crest, a face ends in a point. */
function addQuad(positions: number[], p: Vector3, q: Vector3, r: Vector3, s: Vector3): void {
  for (const [a, b, c] of [[p, r, s], [p, q, r]] as const) {
    if (b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-6) positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  }
}

/** Triangles that all have the same normal. */
function flatPiece(positions: readonly number[], normal: Vector3): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, k) => normal.getComponent(k % 3))), 3));
  return geometry;
}

/** Looks up how high a geometry is over a spot on the ground, or 0 beside it. */
function heightOver(geometry: BufferGeometry): (x: number, z: number) => number {
  const position = geometry.toNonIndexed().getAttribute('position');
  return (x, z) => {
    let height = 0;
    for (let i = 0; i < position.count; i += 3) {
      const [ax, ay, az] = [position.getX(i), position.getY(i), position.getZ(i)];
      const [bx, by, bz] = [position.getX(i + 1), position.getY(i + 1), position.getZ(i + 1)];
      const [cx, cy, cz] = [position.getX(i + 2), position.getY(i + 2), position.getZ(i + 2)];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-9) continue;
      const b = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
      const c = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
      if (b >= 0 && c >= 0 && b + c <= 1) height = Math.max(height, ay + (by - ay) * b + (cy - ay) * c);
    }
    return height;
  };
}

function landform(shape: Range): Landform {
  let green: BufferGeometry | undefined;
  let blank: BufferGeometry | undefined;
  let height: ((x: number, z: number) => number) | undefined;
  // So few faces that it needs no other shape for far away.
  const grassed = () => (green ??= range(shape, false));
  return {
    height: (x, z) => (height ??= heightOver(grassed()))(x, z),
    bare: () => (blank ??= range(shape, true)),
    grassed,
    castsShadow: false,
  };
}

/** One range to a section and two foothills in front of it, all inside the section. */
export const mountains: Relief = {
  // Second-hand, and it shows.
  paper: ['kraft', 'paper'],
  landforms: [...RANGES.map(landform), ...FOOTHILLS.map(hillOf)],
  // Small, or the peaks would look small.
  stands: {
    flat: {
      tree: { squeeze: 1, across: 0, size: 0.5 },
      house: { squeeze: 0.6, across: 0.3, size: 0.5 },
      sheep: { squeeze: 1, across: 0, size: 0.5 },
    },
    // In front of the peaks, on the foothills.
    raised: {
      tree: { squeeze: 0.25, across: 1.15, size: 0.5 },
      house: { squeeze: 0.15, across: 1.4, size: 0.5 },
      sheep: { squeeze: 1, across: 0, size: 0.5 },
    },
  },
  rises: [
    { cell: 4, across: -0.4, shapes: RANGES.map((_, i) => i), dealt: true, fields: [['lilac', 'pine']] },
    { cell: 2, across: 0.85, shapes: [6, 7], fields: [['pine', 'meadow'], ['meadow', 'pine'], ['pine', 'pine']] },
    { cell: 6, across: 0.9, shapes: [7, 6], fields: [['meadow', 'pine'], ['pine', 'meadow']] },
  ],
};
