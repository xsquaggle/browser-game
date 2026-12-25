import { describe, expect, it } from 'vitest';
import { Odometer } from './odometer.ts';

/** The train of the last journey, in cells of half a metre: gains speed over 128 cells, runs, and brakes over 48. */
const FULL = 14.4;
const GAIN = (2 * 128) / FULL;
const RUN = 464 / FULL;
const BRAKE = (2 * 48) / FULL;
function cellAfter(time: number): number {
  if (time < GAIN) return (FULL * time * time) / (2 * GAIN);
  if (time < GAIN + RUN) return 128 + FULL * (time - GAIN);
  const left = Math.max(0, GAIN + RUN + BRAKE - time);
  return 640 - (FULL * left * left) / (2 * BRAKE);
}

describe('Odometer', () => {
  it('knows a moment ahead when a train will reach each beat, however unevenly the frames come', () => {
    const odometer = new Odometer(0, 0);
    let next = 8;
    let worst = 0;
    for (let frame = 1; frame < 100 * 60; frame++) {
      // The picture is drawn at even moments, but the clock of the sound card moves on in steps.
      const time = frame / 60;
      const now = Math.floor(time / 0.01) * 0.01;
      odometer.follow(now, cellAfter(time));
      if (odometer.still) continue;
      for (; next < odometer.cellAt(now + 0.1); next += 8) {
        const planned = odometer.timeOf(next);
        // When it really gets there.
        let due = Math.max(0, time - 0.5);
        while (cellAfter(due) < next && due < 100) due += 0.001;
        if (next < 632) worst = Math.max(worst, Math.abs(planned - due));
      }
    }
    // The last one is where it stands.
    expect(next).toBeGreaterThanOrEqual(640);
    expect(worst).toBeLessThan(0.03);
  });

  it('notices a stand and a jump', () => {
    const odometer = new Odometer(0, 0);
    for (let frame = 1; frame <= 60; frame++) expect(odometer.follow(frame / 60, frame / 6)).toBe(false);
    expect(odometer.rate).toBeCloseTo(10, 0);
    for (let frame = 61; frame <= 120; frame++) odometer.follow(frame / 60, 10);
    expect(odometer.still).toBe(true);
    expect(odometer.follow(2.1, 300)).toBe(true);
    expect(odometer.cell).toBe(300);
  });
});
