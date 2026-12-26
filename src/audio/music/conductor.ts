/**
 * Decides who plays what in each bar. Pure: it reads the score and a list of who is
 * working, and returns notes.
 *
 * Every kind of machine brings a player into the band. The player joins at the next bar
 * line after the machine first strikes, and leaves when it has stopped striking.
 */
import type { InstrumentName } from './instruments/index.ts';
import { chords, figure, part, strokes } from './parts.ts';
import type { Manner, PlannedNote } from './parts.ts';
import { BARS_PER_BLOCK, BLOCKS, FORM, blockAt, chordAt, heightOf, inBar, roundInBar, underInBar } from './score.ts';
import type { Note } from './score.ts';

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
  /** The night carriage hangs under the works, with a music box of its own. */
  night: boolean;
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

/** Kinds of machine that it takes to do without the tune for a while. */
const SOLOISTS = 3;

/** On its first lap after the splice the whole band plays a whole tone higher, in half-tones. */
export const JUBILEE_LIFT = 2;

/** Rhythms of the bellows and of the brass: beat, length, strength. */
export const PUSHES = [[1, 0.4, 0.6], [2.5, 0.3, 0.45], [3, 0.4, 0.6]] as const;
export const FANFARE = [[0, 0.45, 0.8], [1.5, 0.35, 0.65], [2.5, 0.9, 0.75]] as const;

/** Seconds until the held chord is taken up again. A little less than the strings can hold it. */
export const WAIT = 3.8;

/**
 * What the band does while the belt stands and the tune cannot go on: it holds the chord that it had come to, and
 * the music box turns over a note of it now and then. Here a beat is a second. The first silence of the game
 * belongs to the arrival.
 */
export function holdOn(bar: number): PlannedNote[] {
  const chord = chordAt(bar);
  return [
    ...part('strings', chords(chord, -2, [0, 1, 2], [[0, WAIT + 0.2, 0.55]])),
    ...part('musicBox', figure(chord, 4, [null, 0, null, 2, null, 1, null, 3], WAIT / 8, 0.3), { place: 'carriage', pan: -0.1 }),
  ];
}

export function playBar(bar: number, factory: Factory): PlannedNote[] {
  const { block, bar: within } = blockAt(bar);
  const chord = chordAt(bar);
  /** How many times the whole form has gone by, for small changes from one to the next. */
  const round = Math.floor(bar / (BARS_PER_BLOCK * FORM.length));
  const farHills = block === BLOCKS.farHills;
  const secondHalf = within >= BARS_PER_BLOCK / 2;
  const has = (kind: string) => factory.working.has(kind);
  const players = factory.working.size;
  // The machines get eight bars to themselves once there are enough of them to fill those. Before that, the tune starts over instead.
  const solo = block === BLOCKS.shedSolo && has('planter') && players >= SOLOISTS;

  const notes: PlannedNote[] = [];
  const lift = factory.jubilee ? JUBILEE_LIFT : 0;
  const add = (instrument: InstrumentName, line: readonly Note[], manner: Manner = {}) => {
    notes.push(...part(instrument, line, { ...manner, lift }));
  };

  const melody = inBar(block === BLOCKS.shedSolo && !solo ? BLOCKS.settingOff.melody : block.melody, within);

  // The music box sits in the carriage and is worked by the belt itself. It is there from the first crank.
  // It plays nothing but the melody here, so what follows the tune by eye can follow these notes.
  notes.push(...part('musicBox', melody, { octave: 1, place: 'carriage', pan: 0.1, lift }).map((note, i) => ({ ...note, height: heightOf(melody[i]!.step) })));
  if (!has('planter')) {
    // It plays its own accompaniment until the marimba takes that over. The bass alone is too low for small loudspeakers.
    add('musicBox', figure(chord, 4, [0, null, 2, null, 1, null, 2, null], 0.5, 0.36), { place: 'carriage', pan: -0.1 });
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
    add('marimba', figure(chord, 0, climb, 0.5, solo ? 0.85 : 0.5), { pan: 0.3 });
    if (farHills && secondHalf) add('plucked', figure(chord, 7, [0, 1, 2, 3, 2, 3, 2, 1], 0.5, 0.4), { pan: -0.3 });
  }

  if (has('flocker')) {
    // Grass comes up at the end of a phrase, and all through the hills.
    if (farHills) add('celesta', figure(chord, 14, [null, 0, null, 2, null, 1, null, 3], 0.5, 0.45), { pan: 0.45 });
    else if (within % 2 === 1) add('celesta', figure(chord, 14, [null, null, null, null, 0, 1, 2, 3], 0.5, 0.55), { pan: 0.45 });
  }

  if (has('weather-loft')) {
    // Bellows: held chords in the hills, a push on the off-beat elsewhere.
    add('accordion', chords(chord, -2, [1, 2, 3], farHills ? [[0, 3.8, 0.6]] : PUSHES), { pan: -0.4 });
  }

  // The brass stands up for the first lap, whether there are villages or not.
  if (factory.jubilee) add('triangle', strokes([[0, 0.6], [2, 0.4]]), { pan: 0.5 });
  if (has('village-press') || factory.jubilee) {
    if (within % 4 === 3 || solo || (factory.jubilee && within % 2 === 1)) {
      add('brass', chords(chord, -4, [0, 1, 2], FANFARE), { pan: 0.2 });
    }
    add('drum', strokes(farHills ? [[0, 0.8]] : [[0, 0.85], [2, 0.65], [3.5, within % 2 ? 0.45 : 0]]));
  }

  if (has('shaker')) {
    add('brush', strokes([[1, 0.7], [3, 0.75], ...(secondHalf ? ([[3.75, 0.35]] as const) : [])]), { pan: -0.25 });
    add('hiss', strokes([[0.5, 0.5], [1.5, 0.4], [2.5, 0.5], [3.5, 0.45]]), { pan: 0.35 });
  }

  if (factory.mountains || players >= 5) {
    add('strings', inBar(block.strings, within), { strength: farHills ? 0.9 : 0.62 });
    if (farHills) add('strings', melody, { strength: 0.8, octave: 0 });
  }

  // Land comes back upside down, and so does the tune.
  if (factory.undercroft) add('bassoon', underInBar(bar), { strength: 0.9, pan: 0.3, hold: 0.9 });
  // Land comes round again, and so does the tune.
  if (factory.spliced) add('celesta', roundInBar(bar), { octave: 1, strength: 0.6, pan: -0.5 });

  // In the berth it is a lullaby: the tune alone, over two notes that rock. Nobody plays a solo there.
  if (factory.night) {
    const lullaby = inBar(block === BLOCKS.shedSolo ? BLOCKS.settingOff.melody : block.melody, within);
    add('musicBox', lullaby, { octave: 1, strength: 0.38, place: 'berth' });
    add('musicBox', figure(chord, 3, [0, null, null, 2, 1, null, null, 2], 0.5, 0.14), { place: 'berth', pan: -0.15 });
  }

  if (within === 0 && players >= 3 && !factory.jubilee) add('triangle', strokes([[0, 0.7]]), { pan: 0.5 });

  return notes.filter((note) => note.strength > 0);
}
