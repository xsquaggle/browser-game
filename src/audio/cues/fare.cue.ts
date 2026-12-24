import type { Cue } from '../sound.ts';

/** A section passed the window and was paid for. It has to be heard from the shed too, so no wall stands before it. */
export const cue: Cue = {
  recording: 'fare',
  level: 0.12,
  channel: 'effects',
  place: 'page',
  onBeat: true,
};
