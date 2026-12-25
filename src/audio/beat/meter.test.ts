import { describe, expect, it } from 'vitest';
import { BEATS_PER_BAR, Meter, gearFor } from './meter.ts';

const cellsPerSecond = (sectionsPerMinute: number) => (sectionsPerMinute * 8) / 60;

describe('gears', () => {
  it('play a cell as a sixteenth at the design speed, which makes 120 beats a minute', () => {
    expect(gearFor(cellsPerSecond(60), 2)).toBe(4);
    expect((cellsPerSecond(60) * 60) / 4).toBe(120);
  });

  it('keep the tempo between 66 and 180 from the slowest belt to the fastest', () => {
    for (let speed = 10; speed <= 90; speed++) {
      const tempo = (cellsPerSecond(speed) * 60) / gearFor(cellsPerSecond(speed), 2);
      expect(tempo).toBeGreaterThanOrEqual(66);
      expect(tempo).toBeLessThanOrEqual(180);
    }
  });

  it('do not flicker at the edge', () => {
    const up = gearFor(cellsPerSecond(40), 2);
    expect(up).toBe(4);
    expect(gearFor(cellsPerSecond(38), up)).toBe(4);
    expect(gearFor(cellsPerSecond(34), up)).toBe(4);
  });
});

describe('Meter', () => {
  it('answers both ways round alike', () => {
    const meter = new Meter(0, 8);
    for (const cell of [0, 3, 17.25, 400]) expect(meter.cellAt(meter.beatAt(cell))).toBeCloseTo(cell, 9);
  });

  it('changes gear on a bar line and skips no beat', () => {
    const meter = new Meter(0, 4);
    expect(meter.cellsPerBeat).toBe(2);
    let last = 0;
    let changed = 0;
    for (let cell = 0; cell < 200; cell += 0.25) {
      const gear = meter.cellsPerBeat;
      meter.follow(cell, cell < 50 ? 4 : 8);
      const beat = meter.beatAt(cell);
      expect(beat).toBeGreaterThanOrEqual(last);
      expect(beat - last).toBeLessThanOrEqual(0.25 + 1e-9);
      if (meter.cellsPerBeat !== gear) {
        changed++;
        expect(beat % BEATS_PER_BAR).toBeCloseTo(0, 9);
        expect(cell % 8).toBe(0);
      }
      last = beat;
    }
    expect(changed).toBe(1);
    expect(meter.cellsPerBeat).toBe(4);
  });

  it('begins a new game with the first note of the tune, wherever the strip starts', () => {
    for (const start of [0, 144, 152]) {
      for (const speed of [1.6, 4, 12]) {
        const meter = new Meter();
        meter.begin(start + 0.1, speed);
        expect(meter.beatAt(start + 0.1)).toBeGreaterThanOrEqual(0);
        expect(meter.beatAt(start + 0.1)).toBeLessThan(BEATS_PER_BAR);
        for (let cell = start; cell < start + 200; cell++) meter.follow(cell, 12);
        expect(meter.beatAt(Math.ceil((start + 200) / 16) * 16) % BEATS_PER_BAR).toBeCloseTo(0, 9);
      }
    }
  });

  it('runs down with the belt when the gear is kept', () => {
    const meter = new Meter(0, 8);
    const gear = meter.cellsPerBeat;
    for (let cell = 0; cell < 200; cell++) meter.follow(cell, 0.8, true);
    expect(meter.cellsPerBeat).toBe(gear);
    // Called off, it finds the right gear again.
    for (let cell = 200; cell < 300; cell++) meter.follow(cell, 1.6);
    expect(meter.cellsPerBeat).toBe(1);
  });
});
