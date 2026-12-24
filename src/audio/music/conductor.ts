/**
 * Decides who plays what in each bar. Pure: it reads the score and a list of who is
 * working, and returns notes.
 *
 * Every kind of machine brings a player into the band. The player joins at the next bar
 * line after the machine first strikes, and leaves when it has stopped striking.
 */
import type { Place } from '../places.ts';
import type { InstrumentName } from './instruments/index.ts';
import { BARS_PER_BLOCK, BLOCKS, FORM, blockAt, chordAt, inBar, roundInBar, underInBar } from './score.ts';
import type { Note } from './score.ts';
import { chordStep, midiOf } from './theory.ts';

/** What the factory looks like to the band. */
export interface Factory {
  /** Kinds of machine that have struck lately, with how many of each. */
  working: ReadonlyMap<string, number>;
  /** The lower storey is open, so land hangs upside down somewhere. */
  undercroft: boolean;
  /** The strip is a loop. */
  spliced: boolean;
  /** The loop is on its first lap, everything counts as new and fares are double. */
  jubilee: boolean;
  /** There is a second strip, the mountains. */
  mountains: boolean;
}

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
}

/** Loudness of each instrument against the others. Set by measuring, see `npm run check:audio`. */
export const LEVELS: Readonly<Record<InstrumentName, number>> = {
  musicBox: 0.6,
  celesta: 0.39,
  marimba: 0.45,
  bass: 0.36,
  plucked: 0.35,
  clarinet: 0.36,
  bassoon: 0.29,
  accordion: 0.2,
  strings: 0.24,
  brass: 0.165,
  drum: 0.59,
  brush: 0.5,
  hiss: 0.55,
  triangle: 0.22,
};

/** On its first lap after the splice the whole band plays a whole tone higher, in half-tones. */
export const JUBILEE_LIFT = 2;

export function playBar(bar: number, factory: Factory): PlannedNote[] {
  const { block, bar: within } = blockAt(bar);
  const chord = chordAt(bar);
  /** How many times the whole form has gone by, for small changes from one to the next. */
  const round = Math.floor(bar / (BARS_PER_BLOCK * FORM.length));
  const farHills = block === BLOCKS.farHills;
  const solo = block === BLOCKS.shedSolo;
  const secondHalf = within >= BARS_PER_BLOCK / 2;
  const has = (kind: string) => factory.working.has(kind);
  const players = factory.working.size;

  const notes: PlannedNote[] = [];
  const add = (
    instrument: InstrumentName,
    line: readonly Note[],
    { octave = 0, strength = 1, place = 'shed', pan = 0, hold = 1 }: { octave?: number; strength?: number; place?: Place; pan?: number; hold?: number } = {},
  ) => {
    for (const note of line) {
      notes.push({
        instrument,
        midi: midiOf(note.step + octave * 7) + (factory.jubilee ? JUBILEE_LIFT : 0),
        beat: note.beat,
        beats: note.beats * hold,
        strength: note.strength * strength,
        place,
        pan,
      });
    }
  };
  /** Short notes on chord tones, counted upwards from `from`. */
  const figure = (from: number, pattern: readonly (number | null)[], length: number, strength = 0.7): Note[] =>
    pattern.flatMap((index, i) =>
      index === null ? [] : [{ beat: i * length, beats: length, step: chordStep(chord, from, index), strength }],
    );
  const beats = (list: readonly (readonly [beat: number, strength: number])[]): Note[] =>
    list.map(([beat, strength]) => ({ beat, beats: 0.25, step: 0, strength }));

  const melody = inBar(block.melody, within);

  // The music box sits in the carriage and is worked by the belt itself. It is there from the first crank.
  add('musicBox', melody, { octave: 1, place: 'carriage', pan: 0.1 });
  if (!has('crimper') && !solo) {
    // Alone, it plays its own accompaniment.
    add('musicBox', figure(4, [0, null, 2, null, 1, null, 2, null], 0.5, 0.36), { place: 'carriage', pan: -0.1 });
  }

  if (has('shepherd')) {
    add('clarinet', melody, { pan: -0.15, hold: 0.94 });
  } else if (players >= 2) {
    // Until there are sheep, plucked strings carry the tune in the shed.
    add('plucked', melody, { strength: 0.85, pan: -0.1 });
  }

  if (has('crimper')) add('bass', inBar(block.bass, within), { hold: 0.9 });

  if (has('planter')) {
    const climb = farHills ? [0, 1, 2, 3, 4, 3, 2, 1] : round % 2 === 0 ? [0, 2, 1, 3, 2, 4, 1, 3] : [4, 2, 3, 1, 2, 0, 1, 2];
    add('marimba', figure(0, climb, 0.5, solo ? 0.85 : 0.5), { pan: 0.3 });
    if (farHills && secondHalf) add('plucked', figure(7, [0, 1, 2, 3, 2, 3, 2, 1], 0.5, 0.4), { pan: -0.3 });
  }

  if (has('flocker')) {
    // Grass comes up at the end of a phrase, and all through the hills.
    if (farHills) add('celesta', figure(14, [null, 0, null, 2, null, 1, null, 3], 0.5, 0.45), { pan: 0.45 });
    else if (within % 2 === 1) add('celesta', figure(14, [null, null, null, null, 0, 1, 2, 3], 0.5, 0.55), { pan: 0.45 });
  }

  if (has('weather-loft')) {
    // Bellows: held chords in the hills, a push on the off-beat elsewhere.
    const rhythm = farHills ? [[0, 3.8, 0.6]] : [[1, 0.4, 0.6], [2.5, 0.3, 0.45], [3, 0.4, 0.6]];
    for (const voice of [1, 2, 3]) {
      const step = chordStep(chord, -2, voice);
      add('accordion', rhythm.map(([beat, length, strength]) => ({ beat: beat!, beats: length!, step, strength: strength! })), { pan: -0.4 });
    }
  }

  // The brass stands up for the first lap, whether there are villages or not.
  if (factory.jubilee) add('triangle', beats([[0, 0.6], [2, 0.4]]), { pan: 0.5 });
  if (has('village-press') || factory.jubilee) {
    if (within % 4 === 3 || solo || (factory.jubilee && within % 2 === 1)) {
      for (const voice of [0, 1, 2]) {
        const step = chordStep(chord, -4, voice);
        add('brass', [[0, 0.45, 0.8], [1.5, 0.35, 0.65], [2.5, 0.9, 0.75]].map(([beat, length, strength]) => ({ beat: beat!, beats: length!, step, strength: strength! })), { pan: 0.2 });
      }
    }
    add('drum', beats(farHills ? [[0, 0.8]] : [[0, 0.85], [2, 0.65], [3.5, within % 2 ? 0.45 : 0]]));
  }

  if (has('shaker')) {
    add('brush', beats([[1, 0.7], [3, 0.75], ...(secondHalf ? ([[3.75, 0.35]] as const) : [])]), { pan: -0.25 });
    add('hiss', beats([[0.5, 0.5], [1.5, 0.4], [2.5, 0.5], [3.5, 0.45]]), { pan: 0.35 });
  }

  if (factory.mountains || players >= 5) {
    add('strings', inBar(block.strings, within), { strength: farHills ? 0.9 : 0.62 });
    if (farHills) add('strings', melody, { strength: 0.8, octave: 0 });
  }

  // Land comes back upside down, and so does the tune.
  if (factory.undercroft) add('bassoon', underInBar(bar), { strength: 0.9, pan: 0.3, hold: 0.9 });
  // Land comes round again, and so does the tune.
  if (factory.spliced) add('celesta', roundInBar(bar), { octave: 1, strength: 0.6, pan: -0.5 });

  if (within === 0 && players >= 3 && !factory.jubilee) add('triangle', beats([[0, 0.7]]), { pan: 0.5 });

  return notes.filter((note) => note.strength > 0);
}
