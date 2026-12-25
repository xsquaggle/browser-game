import { describe, expect, it } from 'vitest';
import { Governor } from './quality.ts';
import type { Detail } from './quality.ts';

/** Shows frames for a while on a computer that takes so long for each at every level of detail. */
function play(governor: Governor, frames: number, seconds: Record<Detail, number>): Detail {
  for (let i = 0; i < frames; i++) governor.frame(seconds[governor.detail] * (i % 7 === 0 ? 1.6 : 1));
  return governor.detail;
}

describe('choosing the detail by itself', () => {
  it('keeps everything on a computer that keeps up', () => {
    expect(play(new Governor(), 5000, { high: 1 / 60, medium: 1 / 60, low: 1 / 60 })).toBe('high');
    expect(play(new Governor(), 5000, { high: 1 / 144, medium: 1 / 144, low: 1 / 144 })).toBe('high');
  });

  it('steps down as far as it has to and stays there', () => {
    expect(play(new Governor(), 5000, { high: 1 / 38, medium: 1 / 60, low: 1 / 60 })).toBe('medium');
    expect(play(new Governor(), 5000, { high: 1 / 20, medium: 1 / 35, low: 1 / 60 })).toBe('low');
  });

  it('gives the detail back if taking it away does not help', () => {
    const everywhere = { high: 1 / 30, medium: 1 / 30, low: 1 / 30 };
    const governor = new Governor();
    expect(play(governor, 5000, everywhere)).toBe('high');
    const seen = new Set<Detail>();
    for (let i = 0; i < 2000; i++) seen.add(governor.frame(1 / 30));
    expect([...seen]).toEqual(['high']);
  });

  it('takes no notice of a slow moment or a hidden tab', () => {
    const governor = new Governor();
    for (let i = 0; i < 20; i++) {
      play(governor, 80, { high: 1 / 20, medium: 1 / 20, low: 1 / 20 });
      governor.frame(4);
      play(governor, 200, { high: 1 / 60, medium: 1 / 60, low: 1 / 60 });
    }
    expect(governor.detail).toBe('high');
  });
});
