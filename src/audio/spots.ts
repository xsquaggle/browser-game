/** Where the cells of a strip lie. Knows no browser, so it can be tested. */
import { cellCount, pathPoints } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';

export type Strip = ReadonlyState['strips'][number];

/** A point in the works, in metres. */
export interface Spot {
  x: number;
  y: number;
  z: number;
}

export class Spots {
  readonly #paths = new Map<string, { key: string; points: Spot[] }>();

  /**
   * There is an answer for every place, because a sound that comes from slightly the wrong
   * side is better than none. A loop goes round, and an open strip ends at its last cell.
   */
  of(strip: Strip, place: number): Spot {
    const { path } = strip;
    const key = `${path.x} ${path.y} ${path.z} ${path.pieces.map(({ id, sections }) => `${id}${sections}`).join(' ')}`;
    let known = this.#paths.get(strip.id);
    if (known?.key !== key) {
      known = { key, points: pathPoints(path).map(({ x, y }) => ({ x, y, z: path.z })) };
      this.#paths.set(strip.id, known);
    }
    const { points } = known;
    return points[strip.joined ? around(strip, place) : Math.max(0, Math.min(place, points.length - 1))]!;
  }
}

/** The same cell of a loop as a place from 0, however far before the start or past the end it was counted. */
export function around(strip: Strip, place: number): number {
  const cells = cellCount(strip);
  return ((place % cells) + cells) % cells;
}
