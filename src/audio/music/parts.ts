/** Small helpers for writing out what each player does in one bar. */
import type { Place } from '../places.ts';
import type { InstrumentName } from './instruments/index.ts';
import type { Note } from './score.ts';
import { chordStep, midiOf } from './theory.ts';
import type { Chord } from './theory.ts';

export interface PlannedNote {
  instrument: InstrumentName;
  midi: number;
  /** Beats after the bar line, and how long to hold. */
  beat: number;
  beats: number;
  /** Loudness, 0 to 1, before the instrument's own level. */
  strength: number;
  place: Place;
  /** -1 left to 1 right. */
  pan: number;
  /** For the melody: how high the note lies, from 0 for its lowest to 1 for its highest. */
  height?: number;
}

export interface Manner {
  octave?: number;
  strength?: number;
  place?: Place;
  pan?: number;
  /** Share of each note's length that is held. */
  hold?: number;
  /** Raised by this many half-tones. */
  lift?: number;
}

/** A line of the score, given to one player. */
export function part(
  instrument: InstrumentName,
  line: readonly Note[],
  { octave = 0, strength = 1, place = 'shed', pan = 0, hold = 1, lift = 0 }: Manner = {},
): PlannedNote[] {
  return line.map((note) => ({
    instrument,
    midi: midiOf(note.step + octave * 7) + lift,
    beat: note.beat,
    beats: note.beats * hold,
    strength: note.strength * strength,
    place,
    pan,
  }));
}

/** Short notes on chord tones, counted upwards from `from`. */
export function figure(chord: Chord, from: number, pattern: readonly (number | null)[], length: number, strength = 0.7): Note[] {
  return pattern.flatMap((index, i) =>
    index === null ? [] : [{ beat: i * length, beats: length, step: chordStep(chord, from, index), strength }],
  );
}

/** Drum strokes. */
export function strokes(list: readonly (readonly [beat: number, strength: number])[]): Note[] {
  return list.map(([beat, strength]) => ({ beat, beats: 0.25, step: 0, strength }));
}

/** The same rhythm on several chord tones at once. `voices` counts upwards from `from`. */
export function chords(
  chord: Chord,
  from: number,
  voices: readonly number[],
  rhythm: readonly (readonly [beat: number, beats: number, strength: number])[],
): Note[] {
  return voices.flatMap((voice) => {
    const step = chordStep(chord, from, voice);
    return rhythm.map(([beat, beats, strength]) => ({ beat, beats, step, strength }));
  });
}
