import { describe, expect, it } from 'vitest';
import { CELL_LENGTH } from '../../sim/index.ts';
import { CELLS_PER_BEAT, CROSSING, crossingAt, playCrossing } from './crossing.ts';
import { INSTRUMENTS } from './instruments/index.ts';
import { BEATS_PER_BAR } from './score.ts';
import { CHORDS, isChordTone, midiOf } from './theory.ts';

const bars = CROSSING.map((_, bar) => playCrossing(bar));

describe('the last journey', () => {
  it('lasts for the 320 metres that the picture gives it, and begins the tune at the doors', () => {
    const metres = (bar: number) => bar * BEATS_PER_BAR * CELLS_PER_BEAT * CELL_LENGTH;
    expect(metres(CROSSING.length)).toBe(320);
    expect(metres(CROSSING.findIndex(({ block }) => block.name === 'Setting off'))).toBe(64);
    expect(crossingAt(64 / CELL_LENGTH)).toEqual({ bar: 4, beat: 0 });
  });

  it('leaves the first bar to the engine, and plays nothing once the train stands', () => {
    expect(bars[0]).toEqual([]);
    expect(playCrossing(CROSSING.length)).toEqual([]);
  });

  it('is played by everyone but the music box, which nothing turns any more', () => {
    const players = new Set(bars.flat().map(({ instrument }) => instrument));
    const missing = Object.keys(INSTRUMENTS).filter((name) => !players.has(name as 'drum'));
    // The hiss of a brush gives way to real steam.
    expect(missing).toEqual(['musicBox', 'hiss']);
  });

  it('ends on the chord that asks to go home', () => {
    const { block, bar } = CROSSING.at(-1)!;
    expect(block.chords[bar]).toBe('A7');
    const steps = new Map(Array.from({ length: 60 }, (_, i) => [midiOf(i - 30), i - 30]));
    for (const { instrument, midi, beat, beats } of bars.at(-1)!) {
      if (beats < 1.5) continue;
      expect(isChordTone(CHORDS.A7, steps.get(midi)!), `${instrument} ${midi} on beat ${beat + 1}`).toBe(true);
    }
  });

  it('starts every note on a whole cell of rail, and asks nobody for a note they do not have', () => {
    for (const [bar, notes] of bars.entries()) {
      for (const { instrument, midi, beat } of notes) {
        expect((beat * CELLS_PER_BEAT) % 1, `${instrument} in bar ${bar + 1}, beat ${beat + 1}`).toBe(0);
        const { roots } = INSTRUMENTS[instrument];
        const far = roots.length === 1 ? 0 : Math.min(...roots.map((root) => Math.abs(root - midi)));
        expect(far, `${instrument} ${midi} in bar ${bar + 1}`).toBeLessThanOrEqual(4);
      }
    }
  });
});
