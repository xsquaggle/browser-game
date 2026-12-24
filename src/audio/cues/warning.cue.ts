import type { Cue } from '../sound.ts';

/** A quarter of the roll is left. The cue `alarm` is for when it is nearly over. */
export const cue: Cue = {
  recording: 'warning',
  level: 0.42,
  channel: 'effects',
  place: 'shed',
  makeRoom: 2.5,
};
