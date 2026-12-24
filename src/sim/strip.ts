/**
 * How a strip of land is stored and moved. No game rules in here.
 *
 * Cells are kept in a ring and stay in the same slot for good. What moves is `steps`:
 * the cell lying at `place` has the running number `steps - place`, and its slot is
 * that number modulo the length of the ring. So moving the whole strip changes one
 * number, whether it is open or a loop.
 */
import { pathFault, pathSections } from './path.ts';
import type { StripPath } from './path.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, PEGS } from './types.ts';
import type { DeepReadonly, Land, Sight, Strip } from './types.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

export function createStrip(options: {
  id: string;
  path: StripPath;
  joined?: boolean;
  /** In cells per second. */
  speed?: number;
  roll?: number;
}): Strip {
  const { id, path, joined = false, speed = 0, roll = 0 } = options;
  const fault = pathFault(path, joined);
  if (fault) throw new Error(`Strip "${id}": ${fault}`);
  const sections = pathSections(path);
  const cells = sections * CELLS_PER_SECTION;
  return {
    id,
    path,
    land: createLand(cells),
    // Starting one full length in keeps every running number at zero or above.
    steps: cells,
    phase: 0,
    moved: 0,
    speed,
    joined,
    roll,
    seenLast: new Array<Sight>(sections).fill(''),
    seenBefore: new Array<Sight>(sections).fill(''),
    passed: ['', ''],
    fare: 0,
    nets: { tree: [], house: [], sheep: [] },
  };
}

function createLand(cells: number): Land {
  return Object.fromEntries(LAND_FIELDS.map((field) => [field, new Array<number>(cells).fill(0)])) as Land;
}

export function cellCount(strip: ReadonlyStrip): number {
  return strip.land.seed.length;
}

/**
 * The running number of the cell lying at a place. It grows by one per cell and by one
 * length per lap, and carries on across the splice.
 */
export function cellNumber(strip: ReadonlyStrip, place: number): number {
  return strip.steps - place;
}

/**
 * Which peg counts for the section lying at a place, 0 to PEGS - 1. Every machine reads the
 * same number off the same section, so machines with equal pegs work on the same sections.
 */
export function pegAt(strip: ReadonlyStrip, place: number): number {
  return Math.floor(cellNumber(strip, place) / CELLS_PER_SECTION) % PEGS;
}

/** Which slot of `land` holds the cell lying at a place, counted in cells from the start. */
export function slotAt(strip: ReadonlyStrip, place: number): number {
  const cells = cellCount(strip);
  return (((strip.steps - place) % cells) + cells) % cells;
}

/** The index into seenLast and seenBefore of the section to which a slot belongs. */
export function sectionOf(slot: number): number {
  return Math.floor(slot / CELLS_PER_SECTION);
}

/** The place at which the cell in a slot lies now. The reverse of slotAt(). */
export function placeOf(strip: ReadonlyStrip, slot: number): number {
  return slotAt(strip, slot);
}

/** Makes one cell bare. */
export function clearCell(strip: Strip, slot: number): void {
  for (const field of LAND_FIELDS) strip.land[field][slot] = 0;
}

/**
 * Moves the strip by a number of cells, which may be a fraction. `onStep` runs each
 * time every cell has arrived exactly one place further on, with the cells in line with
 * their places, and is where machines act. An open strip draws bare cells off the roll
 * and stops dead when the roll is empty.
 */
export function moveStrip(strip: Strip, cells: number, onStep: () => void): void {
  let left = Math.max(0, cells);
  strip.moved = 0;
  while (left > 0) {
    if (!strip.joined && strip.roll === 0) return;
    const toNextStep = 1 - strip.phase;
    if (left < toNextStep) {
      strip.phase += left;
      strip.moved += left;
      return;
    }
    left -= toNextStep;
    strip.moved += toNextStep;
    strip.phase = 0;
    strip.steps += 1;
    if (!strip.joined) {
      const slot = slotAt(strip, 0);
      clearCell(strip, slot);
      if (cellNumber(strip, 0) % CELLS_PER_SECTION === 0) {
        strip.seenLast[sectionOf(slot)] = strip.seenBefore[sectionOf(slot)] = '';
      }
      strip.roll -= 1;
    }
    onStep();
  }
}

/**
 * Gives the strip a longer or shorter path. The difference, in whole sections, goes in or
 * comes out at the first section edge from `place` on, so that no section is split. Added
 * sections are bare. Sections taken out are gone, with all that stands on them.
 *
 * Land before that edge keeps its running numbers, and with them its pegs. If the change is
 * at the very start, the land after it does.
 */
export function changePath(strip: Strip, path: StripPath, place: number): void {
  const oldCells = cellCount(strip);
  const newCells = pathSections(path) * CELLS_PER_SECTION;
  const added = newCells - oldCells;
  const offset = strip.steps % CELLS_PER_SECTION;
  // A section ends wherever the running number passes a multiple of eight.
  let at = Math.ceil((Math.max(0, place) - offset - 1) / CELLS_PER_SECTION) * CELLS_PER_SECTION + offset + 1;
  while (at > oldCells + Math.min(0, added)) at -= CELLS_PER_SECTION;
  at = Math.max(0, at);

  const next: Strip = {
    ...strip,
    path,
    steps: strip.steps + (place === 0 ? added : 0),
    land: createLand(newCells),
    seenLast: new Array<Sight>(newCells / CELLS_PER_SECTION).fill(''),
    seenBefore: new Array<Sight>(newCells / CELLS_PER_SECTION).fill(''),
  };
  for (let from = 0; from < oldCells; from++) {
    if (from >= at && from < at - added) continue;
    const oldSlot = slotAt(strip, from);
    const newSlot = slotAt(next, from < at ? from : from + added);
    for (const field of LAND_FIELDS) next.land[field][newSlot] = strip.land[field][oldSlot]!;
    next.seenLast[sectionOf(newSlot)] = strip.seenLast[sectionOf(oldSlot)]!;
    next.seenBefore[sectionOf(newSlot)] = strip.seenBefore[sectionOf(oldSlot)]!;
  }
  Object.assign(strip, next);
}
