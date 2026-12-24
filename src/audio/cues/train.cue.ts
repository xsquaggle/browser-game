import type { Cue } from '../sound.ts';

/** The first real train in the game: couplings take the strain, then steam. Play it into the silence. */
export const cue: Cue = {
  recording: 'train',
  level: 0.8,
  channel: 'effects',
  place: 'page',
};
