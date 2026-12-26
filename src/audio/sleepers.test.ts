import { describe, expect, it } from 'vitest';
import { Sleepers } from './sleepers.ts';

describe('the sleepers', () => {
  const listen = (seconds: number, frame: number) => {
    const sleepers = new Sleepers();
    return Array.from({ length: Math.round(seconds / frame) }, (_, i) => sleepers.breathe(i * frame, 0.14)).flat();
  };

  it('breathe twice a second between them, never all at once and never all still', () => {
    const times = listen(600, 1 / 30).map(({ time }) => time).toSorted((a, b) => a - b);
    expect(times.length / 600).toBeCloseTo(2, 0);
    expect(Math.max(...times.slice(1).map((time, i) => time - times[i]!))).toBeLessThan(2.2);
    expect(Math.max(...times.map((from) => times.filter((time) => time >= from && time < from + 1).length))).toBeLessThan(9);
  });

  it('do not catch up after a slow frame', () => {
    const sleepers = new Sleepers();
    sleepers.breathe(0, 0.14);
    expect(sleepers.breathe(60, 0.14).length).toBeLessThanOrEqual(10);
    expect(sleepers.breathe(60.02, 0.14)).toEqual([]);
  });

  it('start afresh for whoever sits down again', () => {
    const sleepers = new Sleepers();
    const first = sleepers.breathe(5, 1);
    sleepers.leave();
    expect(sleepers.breathe(105, 1).map(({ time }) => time - 100)).toEqual(first.map(({ time }) => time).map((time) => expect.closeTo(time, 6)));
  });
});
