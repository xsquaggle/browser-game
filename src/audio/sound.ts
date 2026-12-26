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
  /** A second blow from another tool, once the machine has charged this far again. Left out if it strikes before that. */
  second?: { charge: number; strength: number; rate: number };
  /** For a machine that breathes out instead of striking: until it has charged this far again. */
  breathesUntil?: number;
  /** A second recording that joins in once in so many strikes. */
  occasionally?: { recording: string; level: number; every: number };
}

/** What a fitting adds to the sound of the machine that carries it. */
export interface FittingSound {
  recording: string;
  level: number;
  /**
   * signal: when it lets its machine work again, and softer when it holds it back.
   * struck: with every strike, `cellsLater`.
   * instead: in place of the machine's own blows.
   * shoved: whenever it pushes something off the land.
   */
  when: 'signal' | 'struck' | 'instead' | 'shoved';
  /** For `struck`: cells after the machine's own contact. */
  cellsLater?: number;
  /** For `shoved`: when it comes down, where pegs begin. */
  lands?: { recording: string; level: number };
  /** How far ahead of its machine it works. Not for the sound's file: it is `shovesAhead` in the content manifest. */
  cellsAhead?: number;
}

/** A line of notes in the key of the tune, for one instrument. */
export interface CueNotes {
  instrument: InstrumentName;
  /** Beats after the start, step of the scale, strength, and how many beats to hold it if it does not ring out. */
  line: readonly (readonly [beat: number, step: number, strength: number, beats?: number])[];
  level: number;
  /** A quarter of a second if not given. */
  secondsPerBeat?: number;
}

export interface CuePart {
  recording: string;
  /** Seconds after the cue begins. */
  after: number;
  level: number;
  rate?: number;
  /** Fades out after this many seconds. */
  lasts?: number;
  /** Runs down as it lasts, to this share of its speed and loudness. */
  slowsTo?: number;
}

export interface Cue {
  recording?: string;
  /** Which take to play. A different one every time if not given. */
  take?: number;
  level: number;
  /** More recordings that belong to the same moment. */
  parts?: readonly CuePart[];
  channel: Channel;
  place: Place;
  notes?: CueNotes | readonly CueNotes[];
  /** Makes the music step back for this many seconds. */
  makeRoom?: number;
  /** Called again `within` so many seconds, its notes go one step up the scale each time. After `steps` of them it starts over. */
  climbs?: { within: number; steps?: number };
  /** Waits for the next beat, so that it lands in the music. Not for buttons, which answer at once. */
  onBeat?: boolean;
  /** Playback speed, if the recording needs to sit higher or lower. */
  rate?: number;
  /** Another cue that comes after this one, and how many seconds later. */
  then?: { cue: string; after: number };
}
