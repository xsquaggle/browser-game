/**
 * The Pit. Until the splice everything the player makes ends here: the strip hangs down from the
 * Great Wheel and folds itself up in a heap, land and all. The kerb hides where it ends.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate } from './kit.ts';
import type { InkName } from '../techart/style/inks.ts';
import { STRIP_WIDTH } from './measures.ts';
import { shuffled, surface } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

/** Half the kerb's inner size, its height over the floor, and how far its middle is from the strip. */
const PIT = { x: 4.1, z: 4.7, kerb: 1.5, aside: 0.75 } as const;
/** A little wider than the strip that hangs into it, which must not show. */
const WIDTH = STRIP_WIDTH + 0.6;
const HALF = WIDTH / 2;
/** Radius of a fold, which is half the distance between two layers. */
const FOLD = 0.3;
const LAYERS = 17;
/** The heap comes in this many pieces, so that what is still deep under the floor can stay hidden. */
const PIECES = 4;
const POINTS_PER_LAYER = 15;

interface Fold { x: number; y: number; angle: number }

/** The line of the folded strip, from the floor to the top, seen from the front. */
function line(): Fold[] {
  const random = shuffled(5);
  const points: Fold[] = [];
  for (let layer = 0; layer < LAYERS; layer++) {
    const t = layer / (LAYERS - 1);
    const side = layer % 2 === 0 ? 1 : -1;
    // A mound: wide below, narrow on top, and never quite even.
    const reach = 3.7 - t * t * 1.2 - random() * 0.75;
    const from = points.length ? points[points.length - 1]!.x : -reach;
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = from + (side * reach - from) * u;
      // Every layer sags over the one below.
      const y = layer * FOLD * 2 + 0.55 * t * (1 - (x / 3.8) ** 2) + Math.sin(u * 9 + layer * 2.1) * 0.05;
      points.push({ x, y, angle: side > 0 ? 0 : Math.PI });
    }
    if (layer === LAYERS - 1) break;
    const last = points[points.length - 1]!;
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      points.push({ x: last.x + side * Math.sin(a) * FOLD * 1.5, y: last.y + (1 - Math.cos(a)) * FOLD, angle: side > 0 ? a : Math.PI - a });
    }
  }
  return points;
}

/** The strip along that line, in pieces from the floor up. Alternate layers show its land and the slats under it. */
function heap(): BufferGeometry[] {
  const folds = line();
  const last = folds.length - 1;
  const heaps: BufferGeometry[][] = Array.from({ length: PIECES }, () => []);
  const pieceOf = (point: number) => Math.min(PIECES - 1, Math.floor((point / folds.length) * PIECES));
  // Always a little towards the audience, so that the strip goes in behind the front edge.
  const wander = (i: number) => 0.35 + Math.sin(i * 0.13) * 0.14 + Math.sin(i * 0.047 + 2) * 0.14;
  const at = (i: number, off: number, z: number): [number, number, number] => {
    const { x, y, angle } = folds[i]!;
    return [x - Math.sin(angle) * off, y + Math.cos(angle) * off, z + wander(i)];
  };
  const inksOf: InkName[] = ['meadow', 'paper', 'lime', 'wheat', 'meadow', 'paper', 'lime'];
  // Lengths of different country, one after another.
  for (let start = 0, n = 0; start < last; n++) {
    const piece = pieceOf(start);
    let end = Math.min(last, start + 5 + ((n * 5) % 7));
    while (end - 1 > start && pieceOf(end - 1) !== piece) end--;
    // What fell last is on top, and in the first minutes that is bare paper.
    const name = start > last - 34 ? 'paper' : inksOf[n % inksOf.length]!;
    const band = (off: number, up: boolean) => surface(end - start, 1, (u, v) => at(start + Math.round(u * (end - start)), off, up ? HALF - v * WIDTH : -HALF + v * WIDTH));
    const edge = (z: number, front: boolean) => surface(end - start, 1, (u, v) => at(start + Math.round(u * (end - start)), (front ? v : 1 - v) * 0.2 - 0.1, z));
    heaps[piece]!.push(ink(band(0.1, true), name), ink(band(-0.1, false), 'timber', { tone: -0.1 }), ink(edge(HALF, true), 'plum', { tone: 0.3 }), ink(edge(-HALF, false), 'plum'));
    start = end;
  }
  // Dark between the folds, so that the strip inside does not show.
  const core = Array.from({ length: LAYERS }, (_, layer) => {
    const own = folds.slice(layer * POINTS_PER_LAYER, layer * POINTS_PER_LAYER + 10).map(({ x }) => x);
    return [Math.min(...own) + 0.3, Math.max(...own) - 0.3, layer * FOLD * 2] as const;
  });
  for (let piece = 0; piece < PIECES; piece++) {
    const own = core.filter((_, layer) => pieceOf(layer * POINTS_PER_LAYER) === piece);
    // Up to the first layer of the next piece, so that no gap opens between them.
    const next = core[core.indexOf(own.at(-1)!) + 1];
    if (next) own.push(next);
    const outline = [
      ...own.map(([, right, y]) => [right, y] as [number, number]),
      ...own.map(([left, , y]) => [left, y] as [number, number]).reverse(),
    ];
    heaps[piece]!.push(ink(plate(outline, STRIP_WIDTH + 0.36, { bevel: 0 }).translate(0, 0, 0.05), 'plum', { tone: -0.4 }));
  }
  return heaps.map((pieces) => join(...pieces));
}

function kerb(): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  const random = shuffled(11);
  const long = PIT.x * 2 + 1.8;
  const deep = PIT.z * 2;
  const wall = (length: number, place: (g: BufferGeometry) => BufferGeometry) => {
    pieces.push(ink(place(block(length, PIT.kerb, 0.9, { bevel: 0.06 })), 'dusk', { tone: -0.05 }));
    // Coping stones, a finger apart.
    const stones = Math.round(length / 1.5);
    for (let i = 0; i < stones; i++) {
      const w = length / stones;
      pieces.push(ink(place(block(w - 0.07, 0.34, 1.16, { bevel: 0.07 }).translate(-length / 2 + (i + 0.5) * w, PIT.kerb, 0)), 'dusk', { tone: 0.3 }));
    }
    for (let i = 0; i < length * 0.9; i++) {
      const y = 0.2 + Math.floor(random() * 3) * 0.42;
      pieces.push(ink(place(block(0.7, 0.3, 0.12, { bevel: 0.02 }).translate((random() - 0.5) * (length - 1), y, 0.45)), 'dusk', { tone: 0.28 }));
    }
  };
  wall(long, (g) => g.translate(0, 0, PIT.z + 0.45));
  wall(long, (g) => g.rotateY(Math.PI).translate(0, 0, -PIT.z - 0.45));
  wall(deep, (g) => g.rotateY(Math.PI / 2).translate(PIT.x + 0.45, 0, 0));
  wall(deep, (g) => g.rotateY(-Math.PI / 2).translate(-PIT.x - 0.45, 0, 0));
  return pieces;
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'kerb', material: 'solid', geometry: join(...kerb()).translate(PIT.aside, 0, 0) },
    ...heap().map((geometry, i) => ({ name: `heap-${i + 1}`, material: 'solid' as const, geometry: geometry.translate(PIT.aside, 0, 0) })),
  ],
});

export default build;
