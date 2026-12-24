import type { Cue } from '../sound.ts';

/** The floor opens and the lower storey appears. */
export const cue: Cue = {
  recording: 'undercroft',
  level: 0.75,
  channel: 'effects',
  place: 'shed',
  makeRoom: 5,
};
