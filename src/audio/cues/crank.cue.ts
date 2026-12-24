import type { Cue } from '../sound.ts';

/** One click of the hand crank, in the first minute. Play it once per cell that the crank moves the strip. */
export const cue: Cue = {
  recording: 'crank',
  level: 0.4,
  channel: 'effects',
  place: 'carriage',
};
