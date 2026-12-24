import type { Cue } from '../sound.ts';

/** The nets under the return run drop open, after the splice. The carriage applauds. */
export const cue: Cue = {
  recording: 'nets',
  level: 0.6,
  channel: 'effects',
  place: 'shed',
  then: { cue: 'ovation', after: 0.7 },
};
