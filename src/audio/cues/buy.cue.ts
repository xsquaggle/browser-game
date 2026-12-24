import type { Cue } from '../sound.ts';

/** Something was bought: a stamp, and two notes that rise. */
export const cue: Cue = {
  recording: 'buy',
  level: 0.36,
  channel: 'effects',
  place: 'page',
  notes: { instrument: 'celesta', line: [[0, 11, 0.6], [0.25, 14, 0.8]], level: 0.16 },
};
