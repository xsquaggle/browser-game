/**
 * How to describe a sound. Machines have theirs in `sounds/<id>.sound.ts`, everything
 * else in `cues/<name>.cue.ts`. Both are found by file name.
 */
import type { InstrumentName } from './music/instruments/index.ts';
import type { Channel, Place } from './places.ts';

/** A note played together with a recording, always from the chord the band is on. */
export interface TunedNote {
  instrument: InstrumentName;
  /** Lowest step of the D major scale it may use. See music/theory.ts. */
  from: number;
  /** Chord tones to choose from. Neighbouring bays take neighbouring ones. */
  spread: number;
  level: number;
}

export interface MachineSound {
  /** Name of the recording in recordings/, without take and ending. */
  recording: string;
  level: number;
  /**
   * When in a cell the tool makes contact, 0 up to 1. The design number `strikeAt` in the
   * content manifest wins over this.
   */
  strikeAt: number;
  note?: TunedNote;
  /** Several blows for one strike: cells after the first one, and how loud. */
  ripple?: readonly (readonly [cells: number, strength: number])[];
  /** Sounds once per section and lasts for it. For a machine that works without striking. */
  breathes?: boolean;
  /** A second recording that joins in once in so many strikes. */
  occasionally?: { recording: string; level: number; every: number };
}

export interface Cue {
  recording?: string;
  level: number;
  channel: Channel;
  place: Place;
  /** Notes in the key of the tune: beats after the start, step of the scale, strength. */
  notes?: { instrument: InstrumentName; line: readonly (readonly [beat: number, step: number, strength: number])[]; level: number };
  /** Makes the music step back for this many seconds. */
  makeRoom?: number;
  /** Waits for the next beat, so that it lands in the music. Not for buttons, which answer at once. */
  onBeat?: boolean;
  /** Playback speed, if the recording needs to sit higher or lower. */
  rate?: number;
}
