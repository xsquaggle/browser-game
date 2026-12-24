import { CELL } from '../models/measures.ts';
import { CELLS_PER_SECTION, cellCount, pathPoints, placeOf } from '../sim/index.ts';
import type { DeepReadonly, PathPoint, Strip } from '../sim/index.ts';

/** Beyond this many metres a thing on the land is drawn in its far shape. */
export const NEAR_DISTANCE = 26;
/** At most this many are drawn in full, the nearest first. */
export const MAX_NEAR_THINGS = 500;
/** A section that is near stays so until it is this much further away, so that it cannot flicker. */
const STAY = 1.08;

/** The choice is made again once the camera or the land has gone this many metres, */
const RECHECK = 2;
/** or this many things have come up or gone. */
const RECOUNT = 50;

interface Section {
  strip: number;
  section: number;
  distance: number;
}

/** Decides, section by section, what is near enough to the camera to be drawn in full. */
export class NearSections {
  /** Per strip, one flag per section of land. Sections are counted by slot. */
  #near: Uint8Array[] = [];
  /** Things standing on each section, as last counted by the caller. */
  #things: Uint16Array[] = [];
  #total = 0;
  /** How things were when the choice was last made. */
  #last: { paths: object[]; eye: { x: number; y: number; z: number }; steps: number[]; total: number } | null = null;
  readonly #points = new WeakMap<object, PathPoint[]>();

  isNear(strip: number, slot: number): boolean {
    return this.#near[strip]?.[Math.floor(slot / CELLS_PER_SECTION)] === 1;
  }

  beginCount(strips: readonly DeepReadonly<Strip>[]): void {
    this.#things = strips.map((strip) => new Uint16Array(cellCount(strip) / CELLS_PER_SECTION));
    this.#total = 0;
  }

  count(strip: number, slot: number): void {
    this.#things[strip]![Math.floor(slot / CELLS_PER_SECTION)]! += 1;
    this.#total += 1;
  }

  /** Returns true if any section changed between near and far. */
  update(strips: readonly DeepReadonly<Strip>[], eye: { x: number; y: number; z: number }): boolean {
    if (!this.#isDue(strips, eye)) return false;
    const sections: Section[] = [];
    for (const [index, strip] of strips.entries()) {
      const points = this.#pointsOf(strip);
      for (let section = 0; section < cellCount(strip) / CELLS_PER_SECTION; section++) {
        const { x, y } = points[placeOf(strip, section * CELLS_PER_SECTION + CELLS_PER_SECTION / 2)]!;
        const distance = Math.hypot(x - eye.x, y - eye.y, strip.path.z - eye.z);
        const wasNear = this.#near[index]?.[section] === 1;
        sections.push({ strip: index, section, distance: wasNear ? distance / STAY : distance });
      }
    }
    sections.sort((a, b) => a.distance - b.distance);

    const next = strips.map((strip) => new Uint8Array(cellCount(strip) / CELLS_PER_SECTION));
    let left = MAX_NEAR_THINGS;
    for (const { strip, section, distance } of sections) {
      if (distance > NEAR_DISTANCE) break;
      left -= this.#things[strip]?.[section] ?? 0;
      if (left < 0) break;
      next[strip]![section] = 1;
    }
    const changed = next.some((flags, i) => {
      const old = this.#near[i];
      return !old || old.length !== flags.length || flags.some((flag, section) => flag !== old[section]);
    });
    this.#near = next;
    return changed;
  }

  #isDue(strips: readonly DeepReadonly<Strip>[], { x, y, z }: { x: number; y: number; z: number }): boolean {
    const last = this.#last;
    const due =
      !last ||
      last.paths.length !== strips.length ||
      Math.abs(this.#total - last.total) > RECOUNT ||
      Math.hypot(x - last.eye.x, y - last.eye.y, z - last.eye.z) > RECHECK ||
      strips.some(({ path, steps }, i) => path !== last.paths[i] || Math.abs(steps - last.steps[i]!) * CELL > RECHECK);
    if (due) {
      const paths = strips.map(({ path }) => path);
      this.#last = { paths, eye: { x, y, z }, steps: strips.map(({ steps }) => steps), total: this.#total };
    }
    return due;
  }

  #pointsOf(strip: DeepReadonly<Strip>): PathPoint[] {
    let points = this.#points.get(strip.path);
    if (!points) {
      points = pathPoints(strip.path);
      this.#points.set(strip.path, points);
    }
    return points;
  }
}
