import type { Cue } from '../sound.ts';

/** A machine comes down on the crane. The clamp is the cue `place`, which plays by itself. */
export const cue: Cue = {
  recording: 'crane',
  level: 0.3,
  channel: 'effects',
  place: 'shed',
};
