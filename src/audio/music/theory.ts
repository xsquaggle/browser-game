/**
 * Pitch, counted in steps of the D major scale. Step 0 is D4, step 7 is D5, step -7 is D3.
 */

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const D4 = 62;
const STEPS_PER_OCTAVE = 7;

export function midiOf(step: number): number {
  const octave = Math.floor(step / STEPS_PER_OCTAVE);
  return D4 + octave * 12 + MAJOR[step - octave * STEPS_PER_OCTAVE]!;
}

export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * The scale turned upside down. It turns about F sharp, which keeps the key: D and A
 * change places, G and E change places, and the home chord stays the home chord.
 */
export function upsideDown(step: number): number {
  return 4 - step;
}

/** Chord tones as steps from 0 to 6, the root first. */
export type Chord = readonly number[];

/** Upside down, each of these becomes another of them. See `score.ts`. */
export const CHORDS = {
  Dmaj7: [0, 2, 4, 6],
  Bm7: [5, 0, 2, 4],
  G6: [3, 5, 0, 1],
  A7: [4, 6, 1, 3],
  Gmaj7: [3, 5, 0, 2],
  'F#m7': [2, 4, 6, 1],
} as const satisfies Record<string, Chord>;
export type ChordName = keyof typeof CHORDS;

export function isChordTone(chord: Chord, step: number): boolean {
  return chord.includes(((step % STEPS_PER_OCTAVE) + STEPS_PER_OCTAVE) % STEPS_PER_OCTAVE);
}

/** Counts upwards through the chord tones that lie at `from` or above. Index 0 is the lowest. */
export function chordStep(chord: Chord, from: number, index: number): number {
  let step = from;
  for (let found = 0; ; step++) {
    if (isChordTone(chord, step) && found++ === index) return step;
  }
}
