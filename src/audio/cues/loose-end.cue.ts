import type { Cue } from '../sound.ts';

/** The loose end of the land shoots along the rails, slower and slower, and lies still after 3.9 seconds. */
export const cue: Cue = {
  parts: [
    { recording: 'belt', after: 0, level: 0.6, rate: 1.9, lasts: 3.7, slowsTo: 0.25 },
    { recording: 'paper', after: 0, level: 0.42, rate: 1.5, lasts: 3.7, slowsTo: 0.25 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
