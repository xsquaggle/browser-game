import type { Cue } from '../sound.ts';

/** A peg goes into a peg drum: the machine will strike there. */
export const cue: Cue = {
  recording: 'peg-in',
  level: 0.4,
  channel: 'effects',
  place: 'page',
  notes: { instrument: 'marimba', line: [[0, 7, 0.8]], level: 0.2 },
};
