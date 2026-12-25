import type { Cue } from '../sound.ts';

/** The shaft along a run changes its speed: one gear slides out, and the shaft stands still. */
export const cue: Cue = {
  recording: 'gear-out',
  level: 0.5,
  channel: 'effects',
  place: 'shed',
};
