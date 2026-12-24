import type { Cue } from '../sound.ts';

/** The tail is stitched to the head. */
export const cue: Cue = {
  recording: 'splice',
  level: 0.7,
  channel: 'effects',
  place: 'shed',
  makeRoom: 4,
  then: { cue: 'nets', after: 1.7 },
};
