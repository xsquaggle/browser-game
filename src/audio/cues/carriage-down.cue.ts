import type { Cue } from '../sound.ts';

/** The crane lets another carriage down onto the last roof. It touches after 2.6 seconds, which is the cue `coupled`. */
export const cue: Cue = {
  parts: [
    { recording: 'crane', after: 0, level: 0.34, rate: 0.77, lasts: 2.5 },
    { recording: 'undercroft', after: 0, level: 0.2, rate: 1.3, lasts: 2.4 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
