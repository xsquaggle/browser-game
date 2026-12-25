import { describe, expect, it } from 'vitest';
import { GOVERNOR_TOP, TEETH, TURNS, WEIGHTS, governorLift, governorRatio, lineAt, sectionAt, turned } from '../../techart/gearing.ts';
import { AXLES, DOGS, FLYWHEEL, GEARS, GOVERNOR, LINE } from './drive-measures.ts';
import { outlineOf } from './gears.ts';
import type { Gear } from './gears.ts';
import { TRACK } from './shed-measures.ts';

type Point = readonly [number, number];
interface Placed { gear: Gear; axle: { x: number; y: number }; turns: number }

/** The outline where it stands after so many cells. */
function standing({ gear, axle, turns }: Placed, travel: number): Point[] {
  const angle = turned(travel, turns);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return outlineOf(gear, 4).map(([x, y]) => [axle.x + x * c - y * s, axle.y + x * s + y * c]);
}

function inside([x, y]: Point, outline: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, k = outline.length - 1; i < outline.length; k = i++) {
    const [ax, ay] = outline[i]!, [bx, by] = outline[k]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  return within;
}

function distance([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/** Points along an outline, close enough together that no corner can hide between two. */
function dense(outline: readonly Point[]): Point[] {
  return outline.flatMap(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]!;
    return Array.from({ length: 4 }, (_, k): Point => [x + ((nx - x) * k) / 4, y + ((ny - y) * k) / 4]);
  });
}

/** How far apart two gears are at the closest, below 0 where one is inside the other. */
function gap(a: readonly Point[], b: readonly Point[]): number {
  let least = Infinity;
  for (const [from, to] of [[a, b], [b, a]] as const) {
    for (const point of dense(from)) {
      let near = Infinity;
      for (let i = 0; i < to.length; i++) near = Math.min(near, distance(point, to[i]!, to[(i + 1) % to.length]!));
      least = Math.min(least, inside(point, to) ? -near : near);
    }
  }
  return least;
}

const great: Placed = { gear: { teeth: TEETH.great, ...DOGS, at: Math.PI / TEETH.great }, axle: DOGS.axle, turns: TURNS.great };
const pinion: Placed = { gear: GEARS.pinion, axle: AXLES.pinion, turns: TURNS.pinion };
const second: Placed = { gear: GEARS.second, axle: AXLES.second, turns: TURNS.second };
const fine: Placed = { gear: GEARS.fine, axle: AXLES.second, turns: TURNS.second };
const cross: Placed = { gear: GEARS.cross, axle: AXLES.cross, turns: TURNS.cross };

const pairs: [string, Placed, Placed][] = [
  ['Great Wheel and pinion', great, pinion],
  ['pinion and second wheel', pinion, second],
  ['second wheel and cross shaft', fine, cross],
  ...TEETH.gearing.map((teeth, gearing): [string, Placed, Placed] => [
    `wheel with ${teeth} teeth and governor`,
    { gear: GOVERNOR.wheel(gearing), axle: AXLES.cross, turns: TURNS.cross },
    { gear: GOVERNOR.gear(gearing), axle: { x: GOVERNOR.x, y: AXLES.cross.y + GOVERNOR.rise(gearing) }, turns: -TURNS.cross * governorRatio(gearing) },
  ]),
];

describe.each(pairs)('%s', (_name, a, b) => {
  /** One tooth of each has passed the other after so many cells. */
  const cycle = 1 / Math.abs(a.turns * a.gear.teeth);

  it('pass as many teeth, in opposite directions', () => {
    expect(a.turns * a.gear.teeth).toBeCloseTo(-b.turns * b.gear.teeth, 9);
  });

  it('never cut into each other, and always hold each other', () => {
    for (let i = 0; i < 24; i++) {
      const travel = (cycle * i) / 24;
      const [one, other] = [standing(a, travel), standing(b, travel)];
      const between = gap(one, other);
      expect(between, `at ${travel} cells`).toBeGreaterThan(0);
      expect(between, `at ${travel} cells`).toBeLessThan(0.1);
    }
  });
});

describe('the way of the power', () => {
  it('turns the big wheels of the locomotive once for the pinion, and the strip two cells for a dog', () => {
    expect(TURNS.driver).toBe(1 / 16);
    expect(TURNS.pinion).toBe(1 / 16);
    expect(TURNS.great).toBe(-1 / 128);
    expect(TURNS.second).toBeCloseTo(-1 / 28, 12);
    expect(TURNS.rollers).toBeCloseTo(-3 / 16, 12);
    expect(TURNS.lay).toBeCloseTo(-3 / 16, 12);
  });

  it('turns a line shaft once in a section of land, and twice when it goes fast', () => {
    expect(TURNS.line).toBe(-1 / 8);
    expect((TURNS.drum * TEETH.rings[1]) / TEETH.slider).toBe(-1 / 4);
  });

  it('turns the governor faster, and lifts its balls higher, with every step of gearing', () => {
    const lifts = [16, 24, 36, 54].map((sections, gearing) => {
      const turns = ((sections * 8) / 60) * TURNS.cross * governorRatio(gearing);
      expect(turns).toBeLessThan(GOVERNOR_TOP + 0.1);
      return governorLift(turns);
    });
    expect(lifts[0]).toBeGreaterThan(0.2);
    expect(lifts[3]).toBeGreaterThan(0.99);
    for (let i = 1; i < lifts.length; i++) expect(lifts[i]! - lifts[i - 1]!).toBeGreaterThan(0.15);
    expect(governorLift(0)).toBe(0);
  });
});

describe('a line shaft that changes', () => {
  const at = (cells: number, fast: boolean, changedAt: number | null) => {
    const out = { turned: 0, ring: 0 };
    lineAt(cells, fast, changedAt, out);
    return out;
  };

  it.each([true, false])('stays as it was until its section begins, although it is known before (fast: %s)', (fast) => {
    for (const cells of [38, 39.5, 39.99]) expect(at(cells, fast, 40)).toEqual(at(cells, !fast, null));
  });

  it.each([true, false])('never jumps, and always turns the same way (fast: %s)', (fast) => {
    // The turning counts from the section at which it changed, where slow and fast shafts stand alike.
    let before = at(40, !fast, null).turned - at(40, !fast, null).turned;
    for (let i = 1; i <= 60; i++) {
      const cells = 40 + i / 20;
      const turned = at(cells, fast, 40).turned - at(40, fast, 40).turned;
      expect(turned - before, `at ${cells}`).toBeGreaterThan(0);
      expect(turned - before, `at ${cells}`).toBeLessThan(0.2);
      before = turned;
    }
  });

  it('stands at the same angle at the start of a section, slow or fast', () => {
    for (const cells of [0, 8, 40, 168]) {
      expect(turned(at(cells, true, null).turned, TURNS.line) % (Math.PI * 2)).toBeCloseTo(turned(at(cells, false, null).turned, TURNS.line) % (Math.PI * 2), 9);
    }
    expect(sectionAt(40.3)).toBe(40);
  });

  it('is on one ring or the other two cells later', () => {
    expect(at(40, true, 40).ring).toBe(0);
    expect(at(41, true, 40).ring).toBeCloseTo(0.5);
    expect(at(42, true, 40).ring).toBe(1);
    expect(at(42, true, 40).turned).toBe(84);
    expect(at(42, false, 40).ring).toBe(0);
  });
});

describe('a flywheel', () => {
  it('clears the sleepers under the locomotive, also with its weights on the rim', () => {
    expect(LINE.y - Math.max(FLYWHEEL.radius, WEIGHTS.rim + FLYWHEEL.weight)).toBeGreaterThan(TRACK.sleepers);
  });

  it('has weights that do not run into each other at the hub', () => {
    expect(2 * WEIGHTS.hub * Math.sin(Math.PI / FLYWHEEL.spokes)).toBeGreaterThan(2 * FLYWHEEL.weight);
  });
});
