/**
 * "The Country Goes By": the tune of the Stationary Express, written out.
 *
 * The strip of land goes past the right way up, turns over a wheel, and comes back
 * upside down underneath. The tune does the same. When the factory opens its lower
 * storey, a second voice enters below: the same melody turned upside down, half a loop
 * of pegs behind. It fits because the harmony was chosen for it. Turn Dmaj7, G6, Bm7, A7
 * upside down about F sharp and you get Bm7, A7, Dmaj7, G6, which is the same four bars
 * started two bars later. The middle part, Gmaj7, A7, F#m7, G6, has the same property.
 *
 * Those four bars end on A7, the chord that asks to go home. The tune never answers it,
 * because the train never arrives. Only `ARRIVAL`, played when it does, ends on D.
 */
import { isChordTone, upsideDown } from './theory.ts';
import type { ChordName } from './theory.ts';
import { CHORDS } from './theory.ts';

export const BEATS_PER_BAR = 4;
export const BARS_PER_BLOCK = 8;
export const BEATS_PER_BLOCK = BEATS_PER_BAR * BARS_PER_BLOCK;
/** The lower voice runs this far behind the melody: half of the four bars that eight pegs make. */
export const UNDER_DELAY_BARS = 2;
/** After the splice the melody also comes round again, this far behind itself. */
export const ROUND_DELAY_BARS = 4;

export interface Note {
  /** Beats from the start of the block. */
  beat: number;
  beats: number;
  /** Step of the D major scale. For drums, 0. */
  step: number;
  /** 0 to 1. */
  strength: number;
}

/**
 * Reads a line of music. Bars are divided by `|`. A note is `step:beats`, or just `step`
 * for one beat. `_` is a rest. A `!` after the step makes a note strong, a `?` weak.
 */
export function readLine(text: string, transpose = 0): Note[] {
  const notes: Note[] = [];
  for (const [bar, content] of text.split('|').entries()) {
    let beat = bar * BEATS_PER_BAR;
    for (const token of content.trim().split(/\s+/)) {
      const match = /^(_|-?\d+)([!?]?)(?::(\d*\.?\d+))?$/.exec(token);
      if (!match) throw new Error(`"${token}" is not a note`);
      const beats = Number(match[3] ?? 1);
      if (match[1] !== '_') {
        const strength = match[2] === '!' ? 1 : match[2] === '?' ? 0.45 : 0.72;
        notes.push({ beat, beats, step: Number(match[1]) + transpose, strength });
      }
      beat += beats;
    }
    if (Math.abs(beat - (bar + 1) * BEATS_PER_BAR) > 1e-9) {
      throw new Error(`Bar ${bar + 1} lasts ${beat - bar * BEATS_PER_BAR} beats: ${content.trim()}`);
    }
  }
  return notes;
}

const HOME: readonly ChordName[] = ['Dmaj7', 'G6', 'Bm7', 'A7', 'Dmaj7', 'G6', 'Bm7', 'A7'];
const AWAY: readonly ChordName[] = ['Gmaj7', 'A7', 'F#m7', 'G6', 'Gmaj7', 'A7', 'F#m7', 'G6'];

const SETTING_OFF = `
  2!:1.5 4:.5 6 5:.5 4:.5 | 5!:1.5 4:.5 3 1 | 2!:1.5 4:.5 7 6:.5 5:.5 | 4!:3 _ |
  2!:1.5 4:.5 6 5:.5 4:.5 | 5! 7 8!:1.5 7:.5 | 9!:1.5 7:.5 5 4:.5 3:.5 | 1! 3:.5 1:.5 -1:2`;
const SETTLING_IN = `
  2!:1.5 4:.5 6 5:.5 4:.5 | 5!:1.5 4:.5 3 1 | 2!:.5 4:.5 5:.5 7:.5 9! 7 | 8!:3 _ |
  6!:1.5 5:.5 4 2 | 3!:.5 5:.5 7:.5 8:.5 7! 5 | 9!:1.5 8:.5 7 5 | 6!:1.5 5:.5 4:2`;
const FAR_HILLS = `
  5! 7 9!:2 | 8!:1.5 7:.5 6:2 | 4! 6 8!:2 | 7!:1.5 6:.5 5:2 |
  3! 5 7 9 | 10!:1.5 9:.5 8:2 | 6!:1.5 8:.5 6 4 | 5! 3 1:2`;

const HOME_BASS = `
  -14! _:.5 -14:.5 -10 -12 | -11! _:.5 -11:.5 -9 -10 | -9! _:.5 -9:.5 -12 -14 | -10! _:.5 -10:.5 -13 -15 |
  -14! _:.5 -14:.5 -10 -12 | -11! _:.5 -11:.5 -7 -9 | -9! _:.5 -9:.5 -14 -12 | -10! -13 -15 -13:.5 -15:.5`;
const AWAY_BASS = `
  -11!:1.5 -11:.5 -7 -9 | -10!:1.5 -10:.5 -13 -10 | -12!:1.5 -12:.5 -10 -12 | -13!:1.5 -13:.5 -9 -11 |
  -11!:1.5 -11:.5 -7 -9 | -10!:1.5 -10:.5 -8 -10 | -12!:1.5 -12:.5 -15 -12 | -13! -11 -10 -15`;

/** Two slow lines a tenth apart that walk down the scale. */
const HOME_STRINGS = ['6:4 | 5:4 | 4:4 | 3:4 | 6:4 | 5:4 | 7:4 | 6:4', '-3:4 | -4:4 | -5:4 | -6:4 | -3:4 | -2:4 | -2:4 | -3:4'];
const AWAY_STRINGS = ['5:4 | 6:4 | 8:4 | 7:4 | 9:4 | 8:4 | 6:4 | 5:4', '-2:4 | -3:4 | -3:4 | -4:4 | -2:4 | -1:4 | -3:4 | -6:4'];

export interface Block {
  name: string;
  /** One chord per bar. */
  chords: readonly ChordName[];
  melody: readonly Note[];
  bass: readonly Note[];
  strings: readonly Note[];
}

export function block(name: string, chords: readonly ChordName[], melody: string, bass: string, strings: readonly string[]): Block {
  return {
    name,
    chords,
    melody: melody ? readLine(melody) : [],
    bass: readLine(bass),
    strings: strings.flatMap((line) => readLine(line)),
  };
}

export const BLOCKS = {
  settingOff: block('Setting off', HOME, SETTING_OFF, HOME_BASS, HOME_STRINGS),
  settlingIn: block('Settling in', HOME, SETTLING_IN, HOME_BASS, HOME_STRINGS),
  farHills: block('Far hills', AWAY, FAR_HILLS, AWAY_BASS, AWAY_STRINGS),
  /** No melody. The machines have the floor, if there are enough of them. */
  shedSolo: block('Shed solo', HOME, '', HOME_BASS, HOME_STRINGS),
} as const;

/** The order of the blocks, over and over. At 120 beats a minute one round lasts 96 seconds. */
export const FORM: readonly Block[] = [
  BLOCKS.settingOff,
  BLOCKS.settlingIn,
  BLOCKS.farHills,
  BLOCKS.settlingIn,
  BLOCKS.shedSolo,
  BLOCKS.farHills,
];

const STEPS = FORM.flatMap(({ melody }) => melody.map(({ step }) => step));
const LOWEST = Math.min(...STEPS);
const HIGHEST = Math.max(...STEPS);

/** How high a step lies among all notes of the melody, from 0 to 1. */
export function heightOf(step: number): number {
  return (step - LOWEST) / (HIGHEST - LOWEST);
}

/** The ending: the question that A7 has asked for the whole game is answered at last. */
export const ARRIVAL = {
  chords: ['Dmaj7', 'G6', 'A7', 'Dmaj7'] as readonly ChordName[],
  melody: readLine('2!:1.5 4:.5 6 5:.5 4:.5 | 5! 7 8!:2 | 9!:1.5 8:.5 6:2 | 7!:4'),
  under: readLine('2:1.5 0:.5 -2 -1:.5 0:.5 | -1 -4 -2:2 | -3:1.5 -1:.5 1:2 | -3:4'),
  bass: readLine('-14!:2 -10:2 | -11!:2 -9:2 | -10!:2 -17:2 | -14!:4'),
} as const;

/** A block, and a bar within it. */
export interface Position {
  block: Block;
  bar: number;
}

/** The block that a bar lies in, counting from the start of the tune, and the bar within it. */
export function blockAt(bar: number): Position {
  const index = Math.floor(bar / BARS_PER_BLOCK);
  const block = FORM[((index % FORM.length) + FORM.length) % FORM.length]!;
  return { block, bar: bar - index * BARS_PER_BLOCK };
}

export function chordAt(bar: number): readonly number[] {
  const { block, bar: within } = blockAt(bar);
  return CHORDS[block.chords[within]!];
}

/** The notes of a line that start in the given bar, with `beat` counted from the bar line. */
export function inBar(notes: readonly Note[], bar: number): Note[] {
  const start = bar * BEATS_PER_BAR;
  return notes
    .filter((note) => note.beat >= start && note.beat < start + BEATS_PER_BAR)
    .map((note) => ({ ...note, beat: note.beat - start }));
}

/**
 * The lower voice in a bar: what the melody had two bars earlier, upside down. Where the
 * tune moves from one part to another, the harmony underneath is no longer the one it was
 * written against. There a note that does not belong moves to the nearest one that does.
 */
export function underInBar(bar: number, form: (bar: number) => Position = blockAt): Note[] {
  return fitted(bar, UNDER_DELAY_BARS, upsideDown, form);
}

/** The round: what the melody had four bars earlier. */
export function roundInBar(bar: number): Note[] {
  return fitted(bar, ROUND_DELAY_BARS, (step) => step, blockAt);
}

function fitted(bar: number, delay: number, turn: (step: number) => number, form: (bar: number) => Position): Note[] {
  if (bar < delay) return [];
  const source = form(bar - delay);
  const here = form(bar);
  const chord = CHORDS[here.block.chords[here.bar]!];
  const samePart = source.block.chords === here.block.chords;
  return inBar(source.block.melody, source.bar).map((note) => {
    const step = turn(note.step);
    if (samePart || isChordTone(chord, step)) return { ...note, step };
    const nearest = [step - 1, step + 1].find((other) => isChordTone(chord, other));
    return { ...note, step: nearest ?? step };
  });
}

