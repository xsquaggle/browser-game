import type { Cue } from '../sound.ts';

/** The splicer rolls up on its trolley, and stops after 1.2 seconds. */
export const cue: Cue = {
  recording: 'trolley',
  level: 0.6,
  parts: [{ recording: 'place', after: 1.2, level: 0.55, rate: 0.85 }],
  channel: 'effects',
  place: 'shed',
};
