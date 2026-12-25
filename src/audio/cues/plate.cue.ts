import type { Cue } from '../sound.ts';

/** The plate on a signal arm is flipped over, and the feeler looks for something else. */
export const cue: Cue = {
  recording: 'plate',
  level: 0.4,
  channel: 'effects',
  place: 'shed',
};
