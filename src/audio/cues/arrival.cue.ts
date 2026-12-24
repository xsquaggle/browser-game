import type { InstrumentName } from '../music/instruments/index.ts';
import { ARRIVAL } from '../music/score.ts';
import type { Note } from '../music/score.ts';
import type { Cue, CueNotes } from '../sound.ts';

const part = (instrument: InstrumentName, notes: readonly Note[], level: number, octave = 0): CueNotes => ({
  instrument,
  level,
  secondsPerBeat: 0.58,
  line: notes.map(({ beat, step, strength, beats }) => [beat, step + octave * 7, strength, beats]),
});

/** The train has arrived. The tune comes home for the only time in the game. */
export const cue: Cue = {
  level: 1,
  channel: 'music',
  place: 'page',
  notes: [
    part('musicBox', ARRIVAL.melody, 0.5, 1),
    part('clarinet', ARRIVAL.melody, 0.34),
    part('bassoon', ARRIVAL.under, 0.28),
    part('bass', ARRIVAL.bass, 0.36),
    part('strings', ARRIVAL.melody, 0.2),
  ],
};
