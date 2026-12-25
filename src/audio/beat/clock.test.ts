import { describe, expect, it } from 'vitest';
import { BeltClock, sameMoment } from './clock.ts';

/** Reports a belt to the clock 60 times a second, each report up to 8 ms late, as frames are. */
function run(clock: BeltClock, seconds: number, from: { time: number; cell: number }, speed: (t: number) => number) {
  let { cell } = from;
  let worst = 0;
  const frame = 1 / 60;
  for (let i = 0; i < seconds / frame; i++) {
    const time = from.time + i * frame;
    const late = ((i * 7919) % 8) / 1000;
    clock.follow(time + late, cell + speed(time) * late, speed(time));
    worst = Math.max(worst, Math.abs(clock.cellAt(time) - cell));
    cell += speed(time) * frame;
  }
  return { time: from.time + seconds, cell, worst };
}

describe('BeltClock', () => {
  it('stays on the belt at a steady speed', () => {
    const clock = new BeltClock();
    const { worst } = run(clock, 20, { time: 1, cell: 100 }, () => 8);
    expect(worst / 8).toBeLessThan(0.003);
  });

  it('answers both ways round alike', () => {
    const clock = new BeltClock();
    run(clock, 2, { time: 1, cell: 0 }, () => 8);
    expect(clock.cellAt(clock.timeOf(40))).toBeCloseTo(40, 9);
  });

  it('catches up within half a second when the speed doubles, and never runs backwards', () => {
    const clock = new BeltClock();
    let end = run(clock, 3, { time: 0, cell: 0 }, () => 6);
    let before = clock.cellAt(end.time);
    for (let i = 0; i < 60; i++) {
      end = run(clock, 1 / 60, end, () => 12);
      const after = clock.cellAt(end.time);
      expect(after).toBeGreaterThanOrEqual(before);
      before = after;
    }
    expect(Math.abs(before - end.cell)).toBeLessThan(0.12);
  });

  it('stands still when the belt does, and says that the next cell will never come', () => {
    const clock = new BeltClock();
    const end = run(clock, 3, { time: 0, cell: 0 }, () => 8);
    run(clock, 1.5, end, () => 0);
    expect(clock.still).toBe(true);
    expect(clock.timeOf(end.cell + 3)).toBe(Infinity);
  });

  it('reports a jump when a save is loaded', () => {
    const clock = new BeltClock();
    run(clock, 1, { time: 0, cell: 0 }, () => 8);
    expect(clock.follow(1.02, 5000, 8)).toBe(true);
    expect(clock.cellAt(1.02)).toBeCloseTo(5000);
  });

  it('finds the cell of another belt at the same moment, even if its own has just stopped short of it', () => {
    const [stopping, going] = [new BeltClock(), new BeltClock()];
    const end = run(stopping, 2, { time: 0, cell: 0 }, () => 2);
    run(going, 2, { time: 0, cell: 100 }, () => 8);
    expect(sameMoment(end.cell - 1, stopping, going, 2)).toBeCloseTo(112, -1);
    stopping.follow(2.02, end.cell, 0);
    expect(stopping.timeOf(end.cell + 0.2)).toBe(Infinity);
    expect(sameMoment(end.cell + 0.2, stopping, going, 2.02)).toBe(116);
  });
});
