import type { Cue } from '../sound.ts';

/** The belt moves for the first time, and the carriage is dragged along. The passengers think that they are off. */
export const cue: Cue = {
  recording: 'jolt',
  level: 0.55,
  channel: 'effects',
  place: 'carriage',
  then: { cue: 'applause', after: 1.4 },
};
