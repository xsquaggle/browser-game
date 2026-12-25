import type { Cue } from '../sound.ts';

/** The loose end slides the last bit, and touches the other end after 0.25 seconds. Small and dry, before the needle. */
export const cue: Cue = {
  parts: [
    { recording: 'paper', after: 0, level: 0.3, rate: 1.7, lasts: 0.2 },
    { recording: 'peg-in', after: 0.25, level: 0.5, rate: 0.7 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
