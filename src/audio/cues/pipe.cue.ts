import type { Cue } from '../sound.ts';

/** One more pipe lands on the steam organ, and speaks once. The bigger the boiler, the higher its note. */
export const cue: Cue = {
  recording: 'pipe',
  level: 0.5,
  channel: 'effects',
  place: 'shed',
  makeRoom: 1.2,
  notes: { instrument: 'clarinet', line: [[1, -7, 0.8, 4]], level: 0.4 },
};
