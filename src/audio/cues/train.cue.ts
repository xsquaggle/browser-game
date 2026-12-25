import type { Cue } from '../sound.ts';

/** The first real train in the game: the couplings take the strain. Play it into the silence, as it begins to move. The steam follows its speed. */
export const cue: Cue = {
  recording: 'train',
  level: 0.8,
  channel: 'effects',
  place: 'page',
};
