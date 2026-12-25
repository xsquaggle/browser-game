import type { Cue } from '../sound.ts';

/** The brakes go on at the end of the last journey, 24 metres before the train stands. They hold for 6.6 seconds. */
export const cue: Cue = {
  recording: 'brakes',
  level: 0.42,
  channel: 'effects',
  place: 'shed',
};
