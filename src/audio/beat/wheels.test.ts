import { describe, expect, it } from 'vitest';
import { BELT, RAILS, knockAt } from './wheels.ts';
import type { Track } from './wheels.ts';

const pattern = (track: Track, speed: number) =>
  Array.from({ length: 16 }, (_, cell) => (knockAt(track, cell + 160, speed) ? 'x' : '.')).join('');

describe('wheels', () => {
  it('knock in pairs', () => {
    expect(pattern(BELT, 7)).toBe('xx..xx..xx..xx..');
    expect(pattern(RAILS, 14)).toBe('x.x.....x.x.....');
  });

  it('leave out the lighter knocks when they would run together', () => {
    expect(pattern(BELT, 20)).toBe('x...x...x...x...');
    expect(pattern(BELT, 60)).toBe('x.......x.......');
  });
});
