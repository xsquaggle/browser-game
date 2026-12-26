import type { Cue } from '../sound.ts';

/** A part of the station unfolds like a pop-up card, and stands with one knock after 0.42 s. */
export const cue: Cue = {
  level: 0.8,
  channel: 'effects',
  place: 'shed',
  makeRoom: 0.6,
  parts: [
    { recording: 'open', after: 0, level: 0.55, rate: 0.85 },
    { recording: 'stands', after: 0.42, level: 1 },
  ],
};
