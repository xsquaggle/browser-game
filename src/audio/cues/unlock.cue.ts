import type { Cue } from '../sound.ts';

/** Something new can be built: the call of a station loudspeaker, on the notes of the tune. */
export const cue: Cue = {
  level: 1,
  channel: 'effects',
  place: 'page',
  makeRoom: 1.2,
  notes: {
    instrument: 'celesta',
    line: [[0, 9, 0.7], [0.5, 11, 0.75], [1, 13, 0.8], [1.5, 14, 0.95]],
    level: 0.26,
  },
};
