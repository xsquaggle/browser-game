/** The way the land takes when the works run backwards: over the Great Wheel, along the stage and out through the doors. */
import { CELLS_PER_SECTION, CELL_LENGTH, cellCount } from '../../../sim/index.ts';
import type { DeepReadonly, PathPoint, ReadonlyState, Strip } from '../../../sim/index.ts';
import { pointsOf } from '../../route.ts';
import type { Route } from '../../route.ts';

/**
 * What the two cut ends do: how far they spring back in metres, and over how many metres they curl
 * up, and by what angle. The one on the stage has a machine close behind it, the other has room.
 */
const HEAD = { spring: 0.5, curls: 1, by: 0.8 } as const;
const TAIL = { spring: 1.2, curls: 3, by: 1.25 } as const;
/** So many cells behind them give over. */
const GIVES = 3 * CELLS_PER_SECTION;

const NOWHERE: PathPoint = { x: 0, y: -1e4, angle: 0 };

/** The strip of the player's own land, on its way out and then lying flat. */
export class Lay {
  /** Metres that go out through the doors. The rest comes to lie on the stage. */
  readonly out: number;
  /** The place at which the strip is cut: the left end of the stage. */
  readonly start: number;
  readonly #cells: number;
  readonly #loop: PathPoint[];
  readonly #hidden: Route;
  #points: { curled: number; list: readonly PathPoint[] } | null = null;

  constructor({ strips }: ReadonlyState) {
    const main = strips[0]!;
    this.#cells = cellCount(main);
    this.start = placeOf(main, 'stage');
    const points = pointsOf(main.path);
    const loop = points.slice(0, this.#cells);
    this.#loop = [...loop.slice(this.start), ...loop.slice(0, this.start), loop[this.start]!];
    const stage = main.path.pieces.find(({ id }) => id === 'stage')!.sections * CELLS_PER_SECTION;
    this.out = (this.#cells - stage) * CELL_LENGTH;
    const far = strips[1];
    this.#hidden = { points: Array.from({ length: (far ? cellCount(far) : 0) + 1 }, () => NOWHERE), start: 0, shift: 0 };
  }

  /** Which slot of the land lies so many cells from the far end, once it is all laid out. */
  slotAt(cell: number, steps: number): number {
    return (((steps - this.start - cell) % this.#cells) + this.#cells) % this.#cells;
  }

  /** `gone` is how many metres of the land have left the stage, and `curled` 0 to 1 how far the cut stands open. */
  route(gone: number, curled: number): Route {
    const before = this.out / CELL_LENGTH;
    return { points: this.#pointsWith(curled), start: this.start, shift: Math.max(0, before - gone / CELL_LENGTH) };
  }

  /** For the strip that stays behind. */
  get hidden(): Route {
    return this.#hidden;
  }

  #pointsWith(curled: number): readonly PathPoint[] {
    if (this.#points?.curled === curled) return this.#points.list;
    const loop = this.#loop;
    const [first] = loop as [PathPoint];
    const before = this.out / CELL_LENGTH;
    const run = Array.from({ length: before }, (_, i): PathPoint => ({ ...first, x: first.x - (before - i) * CELL_LENGTH }));
    const list = [...run, ...(curled === 0 ? loop : opened(loop, curled))];
    this.#points = { curled, list };
    return list;
  }
}

function opened(loop: readonly PathPoint[], curled: number): PathPoint[] {
  const last = loop.length - 1;
  const points = loop.map((point, i) => {
    const [head, tail] = [Math.max(0, 1 - i / GIVES) ** 2, Math.max(0, 1 - (last - i) / GIVES) ** 2];
    return head + tail === 0 ? point : between(loop, i + (Math.min(1, curled) * (HEAD.spring * head - TAIL.spring * tail)) / CELL_LENGTH);
  });
  // From where it still lies flat out to its end, each bit is turned a little more towards the land.
  const curl = ({ curls, by }: typeof HEAD | typeof TAIL, end: number, way: 1 | -1) => {
    for (let i = Math.ceil(curls / CELL_LENGTH) - 1; i >= 0; i--) {
      const [flat, point] = [points[end - way * (i + 1)]!, points[end - way * i]!];
      const angle = point.angle + way * by * curled * (1 - (i * CELL_LENGTH) / curls) ** 1.4;
      points[end - way * i] = { x: flat.x + way * Math.cos(angle) * CELL_LENGTH, y: flat.y + way * Math.sin(angle) * CELL_LENGTH, angle };
    }
  };
  curl(HEAD, 0, -1);
  curl(TAIL, last, 1);
  return points;
}

function between(points: readonly PathPoint[], at: number): PathPoint {
  const i = Math.min(points.length - 2, Math.max(0, Math.floor(at)));
  const [a, b] = [points[i]!, points[i + 1]!];
  const u = at - i;
  let turn = b.angle - a.angle;
  turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: a.angle + turn * u };
}

function placeOf(strip: DeepReadonly<Strip>, piece: string): number {
  let place = 0;
  for (const { id, sections } of strip.path.pieces) {
    if (id === piece) return place;
    place += sections * CELLS_PER_SECTION;
  }
  throw new Error(`The main strip has no run called "${piece}"`);
}
