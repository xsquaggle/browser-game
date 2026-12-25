import type { Cue } from '../sound.ts';

/** The rails of the return run come up from the cellar floor, and catch after 1.2 seconds. */
export const cue: Cue = {
  parts: [
    { recording: 'crane', after: 0, level: 0.34, rate: 1.3, lasts: 1.15 },
    { recording: 'gear-in', after: 1.2, level: 0.55, rate: 1.1 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
