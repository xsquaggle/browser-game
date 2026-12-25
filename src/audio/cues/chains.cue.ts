import type { Cue } from '../sound.ts';

/** The hooks slip off, and the chains that have held the locomotive hit the deck after 0.57 seconds and bounce once. */
export const cue: Cue = {
  parts: [
    { recording: 'gear-out', after: 0, level: 0.4, rate: 1.3 },
    // Two chains never land as one.
    { recording: 'chains', after: 0.57, level: 0.8 },
    { recording: 'chains', after: 0.6, level: 0.45, rate: 0.88 },
    { recording: 'fall', after: 0.57, level: 0.5, rate: 0.8 },
    { recording: 'chains', after: 0.76, level: 0.25, rate: 1.12, lasts: 0.2 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
