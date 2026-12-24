import type { Cue } from '../sound.ts';

/** A peg comes out: the machine will rest there. */
export const cue: Cue = {
  recording: 'peg-out',
  level: 0.34,
  channel: 'effects',
  place: 'page',
  notes: { instrument: 'marimba', line: [[0, 4, 0.7]], level: 0.16 },
};
