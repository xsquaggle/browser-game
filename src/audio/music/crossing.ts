/**
 * The last journey. For the whole game a belt has turned a music box and called it a train.
 * Now a real one leads: a beat is four metres of rail. Everybody who has ever joined the
 * band plays the tune through once. Only the music box is missing, because nothing turns it.
 *
 * Pure, like `conductor.ts`: a bar goes in, notes come out.
 */
import { CELLS_PER_SECTION } from '../../sim/index.ts';
import { FANFARE, PUSHES } from './conductor.ts';
import type { InstrumentName } from './instruments/index.ts';
import { chords, figure, part, strokes } from './parts.ts';
import type { Manner, PlannedNote } from './parts.ts';
import { BEATS_PER_BAR, BLOCKS, block, inBar, readLine, underInBar } from './score.ts';
import type { Note, Position } from './score.ts';
import { CHORDS } from './theory.ts';

/** Half metres of rail to a beat, so that a section of land goes by on each. */
export const CELLS_PER_BEAT = CELLS_PER_SECTION;
const CELLS_PER_BAR = CELLS_PER_BEAT * BEATS_PER_BAR;

/** From the first movement to the doors. Nothing plays in the first bar: it belongs to the engine. */
const UNDER_WAY = block(
  'Getting under way',
  ['Dmaj7', 'Dmaj7', 'G6', 'A7'],
  // Somebody remembers how it begins, an octave down. Then everyone climbs to the doors.
  '_:4 | -5:1.5 -3:.5 -1:2 | -2:1.5 -3:.5 -4:2 | -3! -1! 1! 3!',
  '_:4 | -14:2 -14:2 | -11:2 -9:2 | -10! -10! -10! -10:.5 -10:.5',
  ['_:4 | 0:4 | 0:4 | -3:2 1:2', '_:4 | -3:4 | -2:4 | -6:2 -3:2'],
);

/** Under the last bar the train comes to a stand. Each chord is bowed twice, because no bow is this long. */
const LAST_CHORD = ['3:2 3:2', '1:2 1:2', '-1:2 -1:2', '-3:2 -3:2'].flatMap((line) => readLine(line));
const LAST_BASS = readLine('-10!:2 -10:2');

const stretch = (of: Position['block'], from: number, bars: number): Position[] =>
  Array.from({ length: bars }, (_, i) => ({ block: of, bar: from + i }));

/** Bar by bar. It ends on A7, as always. The cue `arrival` answers it once the train stands. */
export const CROSSING: readonly Position[] = [
  ...stretch(UNDER_WAY, 0, 4),
  ...stretch(BLOCKS.settingOff, 0, 8),
  ...stretch(BLOCKS.farHills, 0, 4),
  ...stretch(BLOCKS.settlingIn, 4, 4),
];

/** How loud everyone plays, bar by bar: out through the doors, up into the hills, and down again to the platform. */
const SWELL = [
  0, 0.6, 0.75, 0.95,
  1.15, 1.15, 1.15, 1.15, 1.2, 1.2, 1.25, 1.3,
  1.5, 1.5, 1.5, 1.45,
  1.35, 1.25, 1.1, 0.9,
] as const;

/** The bar and the beat within it that fall on this cell of rail. */
export function crossingAt(cell: number): { bar: number; beat: number } {
  const bar = Math.floor(cell / CELLS_PER_BAR);
  return { bar, beat: (cell - bar * CELLS_PER_BAR) / CELLS_PER_BEAT };
}

export function playCrossing(bar: number): PlannedNote[] {
  const here = CROSSING[bar];
  if (!here) return [];
  const { block: at, bar: within } = here;
  const chord = CHORDS[at.chords[within]!];
  const melody = inBar(at.melody, within);
  const notes: PlannedNote[] = [];
  const add = (instrument: InstrumentName, line: readonly Note[], { strength = 1, ...manner }: Manner = {}) => {
    // Not in the world, because no wall and no distance should come between.
    notes.push(...part(instrument, line, { ...manner, strength: strength * SWELL[bar]!, place: 'page' }));
  };

  if (at === UNDER_WAY) {
    add('bassoon', melody, { pan: 0.2 });
    add('strings', inBar(at.strings, within));
    add('bass', inBar(at.bass, within), { hold: 0.9 });
    if (within === 3) {
      add('clarinet', melody, { octave: 1, strength: 0.8, pan: -0.15 });
      add('strings', melody, { octave: 1, strength: 0.8 });
      add('brass', chords(chord, -4, [0, 1, 2], [[0, 1.9, 0.5], [2, 1.9, 0.8]]), { pan: 0.2 });
      add('drum', strokes([[0, 0.5], [1, 0.55], [2, 0.65], [3, 0.8], [3.5, 0.9]]));
    }
    return notes;
  }

  if (bar === CROSSING.length - 1) {
    add('clarinet', melody, { pan: -0.15 });
    add('bassoon', underInBar(bar, (other) => CROSSING[other]!), { strength: 0.7, pan: 0.3 });
    add('strings', LAST_CHORD, { strength: 0.6 });
    add('bass', LAST_BASS, { strength: 0.8 });
    return notes;
  }

  const hills = at === BLOCKS.farHills;
  /** The last four bars. The brakes go on in the third of them. */
  const comingIn = at === BLOCKS.settlingIn;
  const braking = bar === CROSSING.length - 2;
  const first = within === 0 || bar === CROSSING.length - 4;

  // The tune itself, in octaves. In the hills the brass takes it up too.
  add('strings', melody, { strength: 0.95 });
  add('strings', melody, { octave: 1, strength: hills ? 0.9 : 0.55 });
  add('clarinet', melody, { pan: -0.15, hold: 0.94 });
  if (hills) add('brass', melody, { pan: 0.15, hold: 0.94 });

  // Land that hung upside down for the whole game runs on underneath.
  if (bar >= 6) add('bassoon', underInBar(bar, (other) => CROSSING[other]!), { strength: 0.9, pan: 0.3, hold: 0.9 });
  add('strings', inBar(at.strings, within), { strength: hills ? 0.75 : 0.5 });
  add('bass', inBar(at.bass, within), { hold: 0.9 });

  const climb = hills ? [0, 1, 2, 3, 4, 3, 2, 1] : [0, 2, 1, 3, 2, 4, 1, 3];
  if (!braking) add('marimba', figure(chord, 0, climb, 0.5, 0.45), { pan: 0.35 });
  add('accordion', chords(chord, -2, [1, 2, 3], hills ? [[0, 3.8, 0.6]] : PUSHES), { pan: -0.4 });
  if (hills) {
    add('plucked', figure(chord, 7, [0, 1, 2, 3, 2, 3, 2, 1], 0.5, 0.5), { pan: -0.3 });
    add('celesta', figure(chord, 14, [null, 0, null, 2, null, 1, null, 3], 0.5, 0.5), { pan: 0.45 });
  } else if (within % 2 === 1 && !braking) {
    add('celesta', figure(chord, 14, [null, null, null, null, 0, 1, 2, 3], 0.5, 0.55), { pan: 0.45 });
  }

  if (!hills && (within === 3 || within === 7)) add('brass', chords(chord, -4, [0, 1, 2], FANFARE), { pan: 0.2 });
  if (first) {
    add('brass', chords(chord, -4, [0, 1, 2], [[0, 1.8, 0.8]]), { pan: 0.2 });
    add('triangle', strokes([[0, 0.8]]), { pan: 0.5 });
  }
  if (braking) {
    // The drummer stops with the engine.
    add('drum', strokes([[0, 0.7]]));
  } else {
    add('drum', strokes([[0, 0.9], [2, 0.7], ...(comingIn || within % 2 === 1 ? ([[3.5, 0.45]] as const) : [])]));
    add('brush', strokes([[1, 0.65], [3, 0.7]]), { pan: -0.25 });
  }
  return notes;
}
