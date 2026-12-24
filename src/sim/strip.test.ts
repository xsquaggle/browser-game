import { describe, expect, it } from 'vitest';
import { bayPlace, headsRight, pathFault, pathPoints, pathSections, turningPlaces, wheelRadius } from './path.ts';
import type { PathPiece, StripPath } from './path.ts';
import { loopPath, mountainPath, openPath } from './shed.ts';
import { cellCount, cellNumber, changePath, createStrip, moveStrip, pegAt, placeOf, sectionOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, PEGS } from './types.ts';
import type { Strip } from './types.ts';

const nothing = () => {};

/** A loop of two runs, one below the other: out to the right, and back upside down. */
function ring(sections: number): StripPath {
  const wheel = (id: string): PathPiece => ({ id, kind: 'wheel', sections: 4, turn: -180 });
  const run = (id: string): PathPiece => ({ id, kind: 'run', sections });
  return { x: 0, y: 20, z: 0, pieces: [run('stage'), wheel('right'), run('home'), wheel('left')] };
}

function strip(options: { roll?: number; joined?: boolean; runs?: number } = {}): Strip {
  const made = createStrip({ id: 'test', path: ring(options.runs ?? 6), roll: options.roll ?? 1000 });
  made.joined = options.joined ?? false;
  return made;
}

/** What lies along the strip from its start, read through the ring. */
function along(s: Strip): number[] {
  return Array.from({ length: cellCount(s) }, (_, place) => s.land.tree[slotAt(s, place)]!);
}

/** Marks each cell with its own number, from 1, in order from the start. */
function numbered(s: Strip): Strip {
  for (let place = 0; place < cellCount(s); place++) s.land.tree[slotAt(s, place)] = place + 1;
  return s;
}

describe('moving', () => {
  it('moves every cell one place per step and wraps round a loop', () => {
    const s = numbered(strip({ joined: true }));
    const before = along(s);
    moveStrip(s, 1, nothing);
    expect(along(s)).toEqual([before.at(-1), ...before.slice(0, -1)]);
    moveStrip(s, cellCount(s) - 1, nothing);
    expect(along(s)).toEqual(before);
  });

  it('draws bare cells off the roll while open', () => {
    const s = numbered(strip({ roll: 10 }));
    moveStrip(s, 4, nothing);
    expect(along(s).slice(0, 6)).toEqual([0, 0, 0, 0, 1, 2]);
    expect(s.roll).toBe(6);
  });

  it('stops dead when the roll is empty, and moves again once spliced', () => {
    const s = strip({ roll: 3 });
    moveStrip(s, 10.5, nothing);
    expect(s).toMatchObject({ roll: 0, phase: 0, moved: 3 });
    moveStrip(s, 1, nothing);
    expect(s.moved).toBe(0);
    s.joined = true;
    moveStrip(s, 1.25, nothing);
    expect(s).toMatchObject({ phase: 0.25, moved: 1.25 });
  });

  it('shows a machine every cell exactly once at any speed', () => {
    for (const speed of [0.07, 0.5, 1, 3.3]) {
      const s = strip({ joined: true });
      const seen: number[] = [];
      while (seen.length < cellCount(s)) moveStrip(s, speed, () => seen.push(slotAt(s, 20)));
      expect(new Set(seen.slice(0, cellCount(s))).size).toBe(cellCount(s));
    }
  });

  it('keeps a running number that goes up by one length per lap, across the splice', () => {
    const s = strip();
    moveStrip(s, 13, nothing);
    const first = cellNumber(s, 5);
    s.joined = true;
    moveStrip(s, cellCount(s), nothing);
    expect(cellNumber(s, 5)).toBe(first + cellCount(s));
  });

  it('gives a whole section one peg, which travels with it and counts on across the splice', () => {
    const s = strip();
    const place = 20;
    const read: number[] = [];
    const note = () => read.push(pegAt(s, place));
    moveStrip(s, 40, note);
    s.joined = true;
    moveStrip(s, 3 * cellCount(s), note);
    // From one section edge on, every peg lasts eight cells and is followed by the next one.
    const first = read.findIndex((peg, i) => i > 0 && peg !== read[i - 1]);
    for (let i = first; i < read.length; i++) {
      expect(read[i]).toBe((read[first]! + Math.floor((i - first) / CELLS_PER_SECTION)) % PEGS);
    }
    const peg = pegAt(s, 0);
    moveStrip(s, 5, nothing);
    expect(pegAt(s, 5)).toBe(peg);
  });

  it('finds the place of a slot and the slot of a place', () => {
    const s = strip();
    moveStrip(s, 77, nothing);
    for (const place of [0, 1, 50, cellCount(s) - 1]) expect(placeOf(s, slotAt(s, place))).toBe(place);
  });
});

describe('changing the path', () => {
  const sectionAt = (s: Strip, place: number) => Math.floor(cellNumber(s, place) / CELLS_PER_SECTION);

  it.each([0, 1, 5, 7, 8, 13])('adds bare sections without splitting one, %i steps in', (steps) => {
    const s = strip({ joined: true });
    moveStrip(s, steps, nothing);
    numbered(s);
    const before = along(s);
    changePath(s, ring(8), 20);
    const after = along(s);
    expect(after.filter((n) => n > 0)).toEqual(before);

    const start = after.indexOf(0);
    expect(start).toBeGreaterThanOrEqual(20);
    expect(start).toBeLessThan(20 + CELLS_PER_SECTION);
    expect(after.slice(start, start + 4 * CELLS_PER_SECTION).every((n) => n === 0)).toBe(true);
    expect(sectionAt(s, start - 1)).not.toBe(sectionAt(s, start));
  });

  it('takes out whole sections, with whatever stands on them', () => {
    const s = strip({ joined: true });
    moveStrip(s, 3, nothing);
    numbered(s);
    const before = structuredClone(s);
    changePath(s, ring(8), 20);
    changePath(s, ring(6), 20);
    expect(s).toEqual(before);

    changePath(s, ring(5), 20);
    const left = along(s);
    const gap = left.findIndex((n, i) => i > 0 && n !== left[i - 1]! + 1);
    expect(left[gap]! - left[gap - 1]!).toBe(2 * CELLS_PER_SECTION + 1);
    expect(sectionAt(s, gap - 1)).not.toBe(sectionAt(s, gap));
  });

  it('works at both ends of the strip', () => {
    for (const place of [0, 1e6]) {
      const s = numbered(strip({ joined: true }));
      changePath(s, ring(7), place);
      expect(along(s).filter((n) => n > 0)).toHaveLength(cellCount(strip()));
    }
  });

  it('keeps the pegs of the land that lies before the change, or after one at the start', () => {
    for (const [change, watched, moved] of [[60, 20, 0], [0, 20, 2 * CELLS_PER_SECTION]] as const) {
      const s = strip({ joined: true });
      moveStrip(s, 5, nothing);
      const peg = pegAt(s, watched);
      changePath(s, ring(7), change);
      expect(pegAt(s, watched + moved)).toBe(peg);
    }
  });

  it('keeps what passengers remember with the section they saw', () => {
    const s = strip({ joined: true });
    moveStrip(s, 3, nothing);
    const seen = (place: number) => s.seenLast[sectionOf(slotAt(s, place))];
    s.seenLast[sectionOf(slotAt(s, 100))] = 'scene-wood';
    changePath(s, ring(8), 20);
    expect(seen(100 + 4 * CELLS_PER_SECTION)).toBe('scene-wood');
    expect(s.seenLast.filter((sight) => sight !== '')).toHaveLength(1);
  });
});

describe('path', () => {
  it('must close if the strip is a loop', () => {
    const open: StripPath = { x: 0, y: 0, z: 0, pieces: [{ id: 'a', kind: 'run', sections: 3 }] };
    expect(pathFault(ring(6), true)).toBeNull();
    expect(pathFault(open, false)).toBeNull();
    expect(pathFault(open, true)).toContain('12.00 m away');
  });

  it('puts the return run one wheel below, upside down', () => {
    const path = ring(6);
    const points = pathPoints(path);
    const wheel = path.pieces[1]!;
    if (wheel.kind !== 'wheel') throw new Error('expected a wheel');
    const underneath = points[(6 + 4 + 3) * CELLS_PER_SECTION]!;
    expect(underneath.y).toBeCloseTo(path.y - 2 * wheelRadius(wheel));
    expect(Math.cos(underneath.angle)).toBeCloseTo(-1);
  });

  it('counts bays from the left on every run, and has none on wheels', () => {
    const path = ring(6);
    expect(bayPlace(path, 'stage', 0)).toBe(4);
    // This run is crossed from right to left, so its last section lies in the first bay.
    expect(bayPlace(path, 'home', 0)).toBe((6 + 4 + 5) * CELLS_PER_SECTION + 4);
    expect(bayPlace(path, 'stage', 6)).toBeNull();
    expect(bayPlace(path, 'right', 0)).toBeNull();
  });

  it('gives room for the largest strip', () => {
    expect(pathSections(ring(96))).toBe(200);
    expect(pathFault(ring(97), true)).toContain('200 sections');
  });
});

describe('the shed', () => {
  const across = (path: StripPath, run: string, bay: number) => {
    const place = bayPlace(path, run, bay)!;
    const points = pathPoints(path);
    return (points[place]!.x + points[place + 1]!.x) / 2;
  };

  it('has loops that close at every length of the tension wheel', () => {
    for (const [slack, sections] of [[0, 56], [1, 57], [2, 58], [3, 59]] as const) {
      expect(pathFault(loopPath(slack), true)).toBeNull();
      expect(pathSections(loopPath(slack))).toBe(sections);
    }
    expect(pathFault(mountainPath(), true)).toBeNull();
    expect(pathFault(openPath(false), false)).toBeNull();
    expect(pathFault(openPath(true), false)).toBeNull();
  });

  it('keeps every run where it is when the path grows', () => {
    const at = (path: StripPath, run: string) => pathPoints(path)[bayPlace(path, run, 2)!]!;
    expect(at(openPath(true), 'stage')).toMatchObject({ x: at(openPath(false), 'stage').x });
    for (const run of ['floor', 'ceiling', 'stage']) {
      const [before, after] = [at(openPath(true), run), at(loopPath(1), run)];
      expect(before.x).toBeCloseTo(after.x);
      expect(before.y).toBeCloseTo(after.y);
    }
    expect(at(openPath(false), 'stage').y).toBeCloseTo(at(loopPath(1), 'stage').y);
  });

  it('puts bays with the same number above one another', () => {
    const path = loopPath(1);
    for (let bay = 0; bay < 10; bay++) {
      // The middle cell lies half a cell to the right or left of the middle of the bay.
      const middle = -20 + bay * 4 + 2;
      for (const run of ['floor', 'ceiling', 'stage', 'return']) {
        expect(across(path, run, bay)).toBeCloseTo(middle + (headsRight(path, run) ? 0.25 : -0.25));
      }
    }
    expect(['floor', 'ceiling', 'stage', 'return'].map((run) => headsRight(path, run))).toEqual([true, false, true, false]);
  });

  it('turns the land over once on each wheel at the right-hand end', () => {
    const angle = (path: StripPath, place: number) => pathPoints(path)[place]!.angle;
    for (const [path, count] of [[openPath(false), 1], [openPath(true), 2], [loopPath(1), 2], [mountainPath(), 1]] as const) {
      const places = turningPlaces(path);
      expect(places).toHaveLength(count);
      for (const place of places) {
        expect(Math.cos(angle(path, place - 1))).toBeGreaterThan(0);
        expect(Math.cos(angle(path, place + 1))).toBeLessThan(0.1);
      }
    }
  });
});
