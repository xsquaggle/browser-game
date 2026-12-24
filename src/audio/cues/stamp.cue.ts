import type { Cue } from '../sound.ts';

/** A postcard is stamped: passengers have seen this scene for the first time. */
export const cue: Cue = {
  recording: 'stamp',
  level: 0.5,
  channel: 'effects',
  place: 'page',
  notes: { instrument: 'celesta', line: [[0.5, 9, 0.7], [1, 13, 0.8]], level: 0.14 },
};
