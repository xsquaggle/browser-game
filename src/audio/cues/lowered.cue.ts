import type { Cue } from '../sound.ts';

/** The locomotive comes down off its rollers. They let go at once, and it lands on the rails 0.65 seconds later. */
export const cue: Cue = {
  recording: 'lowered',
  level: 0.95,
  channel: 'effects',
  place: 'shed',
};
