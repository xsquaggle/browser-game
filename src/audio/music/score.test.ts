import { describe, expect, it } from 'vitest';
import { playBar } from './conductor.ts';
import type { Factory } from './conductor.ts';
import { INSTRUMENTS } from './instruments/index.ts';
import { BARS_PER_BLOCK, BLOCKS, FORM, UNDER_DELAY_BARS, blockAt, chordAt, inBar, readLine, underInBar } from './score.ts';
import { CHORDS, isChordTone, midiOf, upsideDown } from './theory.ts';

const BARS = FORM.length * BARS_PER_BLOCK;
const everyBar = Array.from({ length: BARS * 2 }, (_, bar) => bar);

describe('the harmony', () => {
  it('turned upside down is itself, two bars later', () => {
    for (const block of FORM) {
      block.chords.forEach((name, bar) => {
        const turned = CHORDS[name].map((step) => (((upsideDown(step) % 7) + 7) % 7)).sort();
        const later = block.chords[(bar + UNDER_DELAY_BARS) % block.chords.length]!;
        expect(turned, `${name} in bar ${bar + 1} of ${block.name}`).toEqual([...CHORDS[later]].sort());
      });
    }
  });
});

describe('the melody', () => {
  it('fills whole bars, and leans on notes of the chord', () => {
    for (const bar of everyBar) {
      const { block, bar: within } = blockAt(bar);
      for (const note of inBar(block.melody, within)) {
        if (Number.isInteger(note.beat) && note.beats >= 1) {
          expect(isChordTone(chordAt(bar), note.step), `${block.name} bar ${within + 1} beat ${note.beat + 1}`).toBe(true);
        }
      }
    }
  });

  it('fits its own reflection: held notes of the two voices are never a half-tone apart', () => {
    for (const bar of everyBar) {
      const { block, bar: within } = blockAt(bar);
      for (const upper of inBar(block.melody, within)) {
        for (const lower of underInBar(bar)) {
          const together = Math.min(upper.beat + upper.beats, lower.beat + lower.beats) - Math.max(upper.beat, lower.beat);
          const apart = Math.abs(midiOf(upper.step) - midiOf(lower.step));
          if (together >= 1) expect(apart % 12, `bar ${bar + 1}`).not.toBe(1);
        }
      }
    }
  });
});

describe('readLine', () => {
  it('refuses a bar that does not add up', () => {
    expect(() => readLine('0:2 1:1')).toThrow('Bar 1 lasts 3 beats');
  });
});

describe('the band', () => {
  const nobody: Factory = { working: new Map(), undercroft: false, spliced: false, jubilee: false, mountains: false, night: false };
  const all: Factory = {
    working: new Map(['crimper', 'planter', 'flocker', 'shepherd', 'village-press', 'weather-loft', 'shaker'].map((kind) => [kind, 2])),
    undercroft: true,
    spliced: true,
    jubilee: false,
    mountains: true,
    night: true,
  };
  it('says how high each note of the melody lies', () => {
    const heights = everyBar.flatMap((bar) => playBar(bar, all).flatMap(({ height }) => height ?? []));
    expect(heights.length).toBe(everyBar.flatMap((bar) => inBar(blockAt(bar).block.melody, blockAt(bar).bar)).length);
    expect([Math.min(...heights), Math.max(...heights)]).toEqual([0, 1]);
  });

  const players = (factory: Factory) => new Set(everyBar.flatMap((bar) => playBar(bar, factory).map((note) => note.instrument)));

  it('starts with a music box alone', () => {
    expect([...players(nobody)]).toEqual(['musicBox']);
  });

  it('leaves the tune out only when there are enough machines to do without it', () => {
    const solo = everyBar.filter((bar) => blockAt(bar).block === BLOCKS.shedSolo);
    const quietBars = (...kinds: string[]) => solo.filter((bar) => !playBar(bar, { ...nobody, working: new Map(kinds.map((kind) => [kind, 1])) }).some(({ height }) => height !== undefined)).length;
    expect([quietBars(), quietBars('crimper'), quietBars('crimper', 'flocker'), quietBars('crimper', 'shepherd', 'shaker')]).toEqual([0, 0, 0, 0]);
    expect(quietBars('crimper', 'flocker', 'planter')).toBe(solo.length);
  });

  it('gives the night carriage the tune on a music box in every block, and nothing without one', () => {
    const inBerth = (bar: number, factory: Factory) => playBar(bar, factory).filter(({ place }) => place === 'berth');
    const phrases = everyBar.filter((bar) => bar % 2 === 0).map((bar) => [...inBerth(bar, all), ...inBerth(bar + 1, all)]);
    for (const notes of phrases) {
      expect(new Set(notes.map(({ instrument }) => instrument))).toEqual(new Set(['musicBox']));
      expect(notes.length).toBeGreaterThan(8);
    }
    expect(everyBar.flatMap((bar) => inBerth(bar, { ...all, night: false }))).toEqual([]);
  });

  it('gives every kind of machine something to play', () => {
    for (const kind of all.working.keys()) {
      const joined = players({ ...nobody, working: new Map([[kind, 1]]) });
      expect(joined.size, kind).toBeGreaterThan(1);
    }
  });

  it('plays the first lap after the splice a whole tone higher, and adds brass', () => {
    const before = playBar(1, { ...nobody, spliced: true });
    const lap = playBar(1, { ...nobody, spliced: true, jubilee: true });
    const box = (notes: typeof lap) => notes.filter(({ instrument }) => instrument === 'musicBox').map(({ midi }) => midi);
    expect(box(lap)).toEqual(box(before).map((midi) => midi + 2));
    expect(lap.some(({ instrument }) => instrument === 'brass')).toBe(true);
  });

  it('uses every instrument in the end, and none outside its range', () => {
    expect(players(all)).toEqual(new Set(Object.keys(INSTRUMENTS)));
    for (const bar of everyBar) {
      for (const { instrument, midi } of [...playBar(bar, all), ...playBar(bar, { ...all, jubilee: true })]) {
        const { roots } = INSTRUMENTS[instrument];
        if (roots.length === 1) continue;
        const far = Math.min(...roots.map((root) => Math.abs(root - midi)));
        expect(far, `${instrument} ${midi} in bar ${bar + 1}`).toBeLessThanOrEqual(4);
      }
    }
  });
});
