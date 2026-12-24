import { SAMPLE_RATE, randomFrom } from './dsp.ts';
import type { Samples } from './dsp.ts';
import { frequencyOf } from '../theory.ts';
import { brush, drum, hiss, triangle } from './drums.ts';
import type { Instrument } from './instrument.ts';
import { bass, celesta, marimba, musicBox, plucked } from './struck.ts';
import { accordion, bassoon, brass, clarinet, strings } from './sustained.ts';

export { SAMPLE_RATE };
export type { Instrument, Samples };

export const INSTRUMENTS = {
  musicBox,
  celesta,
  marimba,
  bass,
  plucked,
  clarinet,
  bassoon,
  accordion,
  strings,
  brass,
  drum,
  brush,
  hiss,
  triangle,
} as const satisfies Record<string, Instrument>;
export type InstrumentName = keyof typeof INSTRUMENTS;

export const INSTRUMENT_NAMES = Object.keys(INSTRUMENTS) as InstrumentName[];

/** Works out one note. The same note always comes out the same. */
export function renderNote(name: InstrumentName, root: number): Samples[] {
  const random = randomFrom(root * 131 + INSTRUMENT_NAMES.indexOf(name) + 1);
  return INSTRUMENTS[name].render(frequencyOf(root), random);
}
