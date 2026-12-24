import type { Samples } from './dsp.ts';

/**
 * An instrument is a recipe. Before the game starts it is worked out once for a few
 * notes, and every other note is one of those played slightly faster or slower.
 */
export interface Instrument {
  /** The notes worked out, as MIDI numbers. Drums have one, and always play it as it is. */
  roots: readonly number[];
  /** One channel, or two for a sound with width of its own. */
  render(frequency: number, random: () => number): Samples[];
  /** Seconds a note takes to fade once it ends. Null: it rings until it has died away. */
  release: number | null;
}

/** Every `gap` half-tones from `low` to `high`. */
export function spread(low: number, high: number, gap: number): number[] {
  return Array.from({ length: Math.floor((high - low) / gap) + 1 }, (_, i) => low + i * gap);
}
