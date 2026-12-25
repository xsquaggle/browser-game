import { CELL } from '../models/measures.ts';
import { CELLS_PER_SECTION, cellCount, pieceStart, placeOf } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { QUALITY } from './quality.ts';
import { pointOn, pointsOf } from './route.ts';
import type { Routes } from './route.ts';

/** At most this many are drawn in full, the nearest first. */
export const MAX_NEAR_THINGS = 500;
/** A section that is near stays so until it is this much further away, so that it cannot flicker. */
const STAY = 1.08;

/** The choice is made again once the camera or the land has gone this many metres, */
const RECHECK = 2;
/** or this many things have come up or gone. */
const RECOUNT = 50;

/** Land this many metres below the stage may be up in the sun before the next choice. */
const DAWN = RECHECK + 1.5;

interface Section {
  strip: number;
  section: number;
  distance: number;
}

/**
 * Decides, section by section, what is near enough to the camera to be drawn in full, and what is
 * high enough to stand in the sun and cast a shadow.
 */
export class NearSections {
  /** Beyond this many metres a thing on the land is drawn in its far shape. */
  #reach = QUALITY.high.nearDistance;
  /** Per strip, one flag per section of land. Sections are counted by slot. */
  #near: Uint8Array[] = [];
  #sunny: Uint8Array[] = [];
  /** Things standing on each section, as last counted by the caller. */
  #things: Uint16Array[] = [];
  #total = 0;
  /** How things were when the choice was last made. */
  #last: { paths: object[]; eye: { x: number; y: number; z: number }; gone: number[]; total: number } | null = null;

  setReach(metres: number): void {
    if (metres === this.#reach) return;
    this.#reach = metres;
    this.#last = null;
  }

  isNear(strip: number, slot: number): boolean {
    return this.#near[strip]?.[Math.floor(slot / CELLS_PER_SECTION)] === 1;
  }

  isSunny(strip: number, slot: number): boolean {
    return this.#sunny[strip]?.[Math.floor(slot / CELLS_PER_SECTION)] === 1;
  }

  beginCount(strips: readonly DeepReadonly<Strip>[]): void {
    this.#things = strips.map((strip) => new Uint16Array(cellCount(strip) / CELLS_PER_SECTION));
    this.#total = 0;
  }

  count(strip: number, slot: number): void {
    this.#things[strip]![Math.floor(slot / CELLS_PER_SECTION)]! += 1;
    this.#total += 1;
  }

  /** Returns true if any section changed between near and far, or between day and night. */
  update(strips: readonly DeepReadonly<Strip>[], eye: { x: number; y: number; z: number }, routes: Routes = []): boolean {
    if (!this.#isDue(strips, eye, routes)) return false;
    const sections: Section[] = [];
    const sunny = strips.map((strip) => new Uint8Array(cellCount(strip) / CELLS_PER_SECTION));
    for (const [index, strip] of strips.entries()) {
      const route = routes[index];
      const own = pointsOf(strip.path);
      const points = route?.points ?? own;
      const dawn = own[pieceStart(strip.path, 'stage') ?? 0]!.y - DAWN;
      for (let section = 0; section < cellCount(strip) / CELLS_PER_SECTION; section++) {
        const place = placeOf(strip, section * CELLS_PER_SECTION + CELLS_PER_SECTION / 2);
        const { x, y } = points[route ? Math.floor(pointOn(route, place, cellCount(strip))) : place]!;
        const distance = Math.hypot(x - eye.x, y - eye.y, strip.path.z - eye.z);
        if (y > dawn) sunny[index]![section] = 1;
        const wasNear = this.#near[index]?.[section] === 1;
        sections.push({ strip: index, section, distance: wasNear ? distance / STAY : distance });
      }
    }
    sections.sort((a, b) => a.distance - b.distance);

    const next = strips.map((strip) => new Uint8Array(cellCount(strip) / CELLS_PER_SECTION));
    let left = MAX_NEAR_THINGS;
    for (const { strip, section, distance } of sections) {
      if (distance > this.#reach) break;
      left -= this.#things[strip]?.[section] ?? 0;
      if (left < 0) break;
      next[strip]![section] = 1;
    }
    const changed = differ(next, this.#near) || differ(sunny, this.#sunny);
    this.#near = next;
    this.#sunny = sunny;
    return changed;
  }

  #isDue(strips: readonly DeepReadonly<Strip>[], { x, y, z }: { x: number; y: number; z: number }, routes: Routes): boolean {
    const last = this.#last;
    const gone = strips.map(({ steps }, i) => steps + (routes[i]?.shift ?? 0));
    const due =
      !last ||
      last.paths.length !== strips.length ||
      Math.abs(this.#total - last.total) > RECOUNT ||
      Math.hypot(x - last.eye.x, y - last.eye.y, z - last.eye.z) > RECHECK ||
      strips.some(({ path }, i) => path !== last.paths[i] || Math.abs(gone[i]! - last.gone[i]!) * CELL > RECHECK);
    if (due) {
      const paths = strips.map(({ path }) => path);
      this.#last = { paths, eye: { x, y, z }, gone, total: this.#total };
    }
    return due;
  }
}

function differ(next: readonly Uint8Array[], old: readonly Uint8Array[]): boolean {
  return next.some((flags, i) => flags.length !== old[i]?.length || flags.some((flag, section) => flag !== old[i]![section]));
}
