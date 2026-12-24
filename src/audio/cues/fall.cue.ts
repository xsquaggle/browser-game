import type { Cue } from '../sound.ts';

/** Land came loose and landed on the run below. The player needs to hear this, so the band steps back. */
export const cue: Cue = {
  recording: 'fall',
  level: 0.85,
  channel: 'effects',
  place: 'shed',
  makeRoom: 0.25,
};
