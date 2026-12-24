import type { Cue } from '../sound.ts';

/** The locomotive coughs into life and takes over from the crank. */
export const cue: Cue = {
  recording: 'engine',
  level: 0.6,
  channel: 'effects',
  place: 'shed',
  makeRoom: 1.5,
};
