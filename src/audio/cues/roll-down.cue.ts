import type { Cue } from '../sound.ts';

/** The empty roll sinks into the floor on its chains, and lands after 1.85 seconds. */
export const cue: Cue = {
  parts: [
    { recording: 'crane', after: 0, level: 0.32, rate: 0.78, lasts: 1.8 },
    { recording: 'undercroft', after: 0, level: 0.4, rate: 1.15, lasts: 1.75 },
    { recording: 'fall', after: 1.85, level: 0.6, rate: 0.7 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
