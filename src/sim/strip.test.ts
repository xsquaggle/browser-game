import { describe, expect, it } from 'vitest';
import { bayPlace, pathFault, pathPoints, pathSections, placesBeneath, wheelRadius } from './path.ts';
import type { StripPath } from './path.ts';
import { testPath } from './rules.ts';
import { cellCount, cellNumber, changePath, createStrip, moveStrip, pegAt, placeOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, PEGS } from './types.ts';
import type { Strip } from './types.ts';

const nothing = () => {};

function strip(options: { roll?: number; joined?: boolean; runs?: number } = {}): Strip {
  const made = createStrip({ id: 'test', path: testPath(0, options.runs ?? 6), speed: 1, roll: options.roll ?? 1000 });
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
  const sectionOf = (s: Strip, place: number) => Math.floor(cellNumber(s, place) / CELLS_PER_SECTION);

  it.each([0, 1, 5, 7, 8, 13])('adds bare sections without splitting one, %i steps in', (steps) => {
    const s = strip({ joined: true });
    moveStrip(s, steps, nothing);
    numbered(s);
    const before = along(s);
    expect(changePath(s, testPath(0, 8), 20)).toEqual({ ok: true });
    const after = along(s);
    expect(after.filter((n) => n > 0)).toEqual(before);

    const start = after.indexOf(0);
    expect(start).toBeGreaterThanOrEqual(20);
    expect(start).toBeLessThan(20 + CELLS_PER_SECTION);
    expect(after.slice(start, start + 4 * CELLS_PER_SECTION).every((n) => n === 0)).toBe(true);
    expect(sectionOf(s, start - 1)).not.toBe(sectionOf(s, start));
  });

  it('takes the same sections out again, and refuses if they are not bare', () => {
    const s = strip({ joined: true });
    moveStrip(s, 3, nothing);
    numbered(s);
    const before = structuredClone(s);
    changePath(s, testPath(0, 8), 20);
    expect(changePath(s, testPath(0, 6), 20)).toEqual({ ok: true });
    expect(s).toEqual(before);
    expect(changePath(s, testPath(0, 5), 20)).toMatchObject({ ok: false });
    expect(s).toEqual(before);
  });

  it('works at both ends of the strip', () => {
    for (const place of [0, 1e6]) {
      const s = numbered(strip({ joined: true }));
      expect(changePath(s, testPath(0, 7), place)).toEqual({ ok: true });
      expect(along(s).filter((n) => n > 0)).toHaveLength(cellCount(strip()));
    }
  });
});

describe('path', () => {
  it('closes, and refuses one that does not', () => {
    expect(pathFault(testPath(0, 6))).toBeNull();
    const open: StripPath = { x: 0, y: 0, z: 0, pieces: [{ id: 'a', kind: 'run', sections: 3 }] };
    expect(pathFault(open)).toContain('12.00 m away');
  });

  it('puts the return run one wheel below, upside down', () => {
    const path = testPath(0, 6);
    const points = pathPoints(path);
    const wheel = path.pieces[1]!;
    if (wheel.kind !== 'wheel') throw new Error('expected a wheel');
    const underneath = points[(6 + 4 + 3) * CELLS_PER_SECTION]!;
    expect(underneath.y).toBeCloseTo(path.y - 2 * wheelRadius(wheel));
    expect(Math.cos(underneath.angle)).toBeCloseTo(-1);
  });

  it('knows bays by run, and has none on wheels', () => {
    const path = testPath(0, 6);
    expect(bayPlace(path, 'stage', 0)).toBe(4);
    expect(bayPlace(path, 'home', 1)).toBe((6 + 4 + 1) * CELLS_PER_SECTION + 4);
    expect(bayPlace(path, 'stage', 6)).toBeNull();
    expect(bayPlace(path, 'right', 0)).toBeNull();
  });

  it('finds the upright run beneath an inverted one', () => {
    // Four storeys: out, back upside down, out again, back upside down, and up the side.
    const path: StripPath = {
      x: 0,
      y: 40,
      z: 0,
      pieces: [
        { id: 'one', kind: 'run', sections: 6 },
        { id: 'a', kind: 'wheel', sections: 2, turn: -180 },
        { id: 'two', kind: 'run', sections: 6 },
        { id: 'b', kind: 'wheel', sections: 2, turn: 180 },
        { id: 'three', kind: 'run', sections: 6 },
      ],
    };
    const beneath = placesBeneath(path);
    const points = pathPoints(path);
    const start = 8 * CELLS_PER_SECTION;
    for (let place = start; place < start + 6 * CELLS_PER_SECTION; place++) {
      const below = beneath[place]!;
      expect(below).toBeGreaterThanOrEqual(16 * CELLS_PER_SECTION);
      const middle = (p: number) => (points[p]!.x + points[p + 1]!.x) / 2;
      expect(middle(below)).toBeCloseTo(middle(place));
    }
    expect(beneath.slice(0, start).every((place) => place === -1)).toBe(true);
  });

  it('gives room for the largest strip', () => {
    expect(pathSections(testPath(0, 96))).toBe(200);
    expect(pathFault(testPath(0, 97))).toContain('200 sections');
  });
});
