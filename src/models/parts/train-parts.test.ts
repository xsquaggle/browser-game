import { describe, expect, it } from 'vitest';
import { REGULATOR, SLIDE, slideAt } from './train-parts.ts';

describe('the way of the regulator along the ledge', () => {
  it('starts where the crank stands and ends at the post', () => {
    expect(slideAt(0)).toEqual({ x: 0, y: 0, z: 0, size: 1 });
    const { x, z, size } = slideAt(1);
    expect([x, z, size]).toEqual([SLIDE.x, SLIDE.z, SLIDE.size]);
  });

  it('keeps its foot on the ledge all the way, and never turns back', () => {
    let before = slideAt(0);
    for (let share = 0.05; share <= 1; share += 0.05) {
      const now = slideAt(share);
      expect(now.y - REGULATOR.ledge * now.size).toBeCloseTo(-REGULATOR.ledge, 9);
      expect(now.x).toBeGreaterThan(before.x);
      expect(now.z).toBeGreaterThanOrEqual(before.z);
      before = now;
    }
  });
});
