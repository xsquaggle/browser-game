import type { FittingSound } from '../sound.ts';

/** Knocks firm what its machine has just stood on the land. On a run of strikes, blow and knock take turns. */
export const sound: FittingSound = {
  recording: 'mallet',
  level: 0.3,
  when: 'struck',
  cellsLater: 0.5,
};
