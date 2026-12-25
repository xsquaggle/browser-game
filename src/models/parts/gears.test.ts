import { describe, expect, it } from 'vitest';
import { TEETH, TURNS, governorRatio, turned } from '../../techart/gearing.ts';
import { AXLES, DOGS, GEARS, GOVERNOR, LAY } from './drive-measures.ts';
import { outlineOf } from './gears.ts';
import type { Gear } from './gears.ts';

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
const change: Placed = { gear: GOVERNOR.change, axle: { x: GOVERNOR.x, y: LAY.y }, turns: TURNS.lay };

const pairs: [string, Placed, Placed][] = [
  ['Great Wheel and pinion', great, pinion],
  ['pinion and second wheel', pinion, second],
  ['second wheel and cross shaft', fine, cross],
  ...TEETH.governor.map((teeth, gearing): [string, Placed, Placed] => [`governor with ${teeth} teeth`, change, {
    gear: GOVERNOR.wheel(gearing),
    axle: { x: GOVERNOR.x, y: LAY.y + GOVERNOR.rise(gearing) },
    turns: -TURNS.lay * governorRatio(gearing),
  }]),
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
    expect(TURNS.second).toBe(-1 / 32);
    expect(TURNS.rollers).toBe(-3 / 16);
    expect(TURNS.lay).toBe(-3 / 16);
  });

  it('turns a line shaft once in a section of land, and twice when it goes fast', () => {
    expect(TURNS.line).toBe(-1 / 8);
    expect((TURNS.drum * TEETH.rings[1]) / TEETH.slider).toBe(-1 / 4);
  });

  it('gives the governor the same speed at the top of every step of gearing', () => {
    [16, 24, 36, 54].forEach((sections, gearing) => {
      const cells = (sections * 8) / 60;
      expect(cells * TURNS.cross * governorRatio(gearing)).toBeCloseTo(0.4, 9);
    });
  });
});
