import type { Cue } from '../sound.ts';

/** A few passengers clap, because the train has started or has got somewhere. */
export const cue: Cue = {
  recording: 'applause',
  take: 0,
  level: 0.4,
  channel: 'effects',
  place: 'carriage',
};
