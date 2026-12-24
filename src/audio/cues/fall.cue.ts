import type { Cue } from '../sound.ts';

/** Something came off the land, for the first time in a while. The player needs to hear this, so the band steps back. */
export const cue: Cue = {
  recording: 'fall',
  level: 0.85,
  channel: 'effects',
  place: 'shed',
  makeRoom: 0.25,
};
