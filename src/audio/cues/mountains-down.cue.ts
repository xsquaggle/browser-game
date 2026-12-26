import type { Cue } from '../sound.ts';

/** The frame of the mountains comes down on the crane. It stands after 4.1 seconds, which is the cue `mountains-stand`. */
export const cue: Cue = {
  parts: [
    { recording: 'undercroft', after: 0, level: 0.4, rate: 0.85, lasts: 4 },
    { recording: 'crane', after: 0, level: 0.34, rate: 0.62, lasts: 3.1 },
    { recording: 'crane', after: 2.9, level: 0.34, rate: 0.62, lasts: 1.1 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
