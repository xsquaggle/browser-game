import type { Cue } from '../sound.ts';

/** The crane lets go of a carriage. Its two chains fall together after 0.32 seconds, and touch once more at 0.8. */
export const cue: Cue = {
  parts: [
    { recording: 'gear-out', after: 0, level: 0.25, rate: 1.3 },
    { recording: 'knock', after: 0.32, level: 1 },
    { recording: 'chains', after: 0.34, level: 0.4, rate: 0.85 },
    { recording: 'knock', after: 0.8, level: 0.4, rate: 1.1 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
  // The works are loud, and this is small.
  makeRoom: 1.2,
};
