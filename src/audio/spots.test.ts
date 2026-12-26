import { describe, expect, it } from 'vitest';
import { cellCount, pathPoints } from '../sim/index.ts';
import { PretendFactory } from './bench/pretend-factory.ts';
import { Spots } from './spots.ts';

describe('spots', () => {
  const stripOf = (spliced: boolean) => new PretendFactory({ undercroft: true, spliced }).state.strips[0]!;
  const spots = new Spots();

  it('goes round a loop, past either end', () => {
    const loop = stripOf(true);
    const cells = cellCount(loop);
    expect(spots.of(loop, -1)).toEqual(spots.of(loop, cells - 1));
    expect(spots.of(loop, cells + 3)).toEqual(spots.of(loop, 3));
    const [first, last] = [spots.of(loop, 0), spots.of(loop, -1)];
    expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeCloseTo(0.5, 1);
  });

  it('stays on an open strip', () => {
    const strip = stripOf(false);
    const points = pathPoints(strip.path);
    expect(spots.of(strip, -1)).toMatchObject({ x: points[0]!.x, y: points[0]!.y });
    expect(spots.of(strip, 1e6)).toMatchObject({ x: points.at(-1)!.x, y: points.at(-1)!.y });
  });
});
