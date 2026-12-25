import type { Cue } from '../sound.ts';

/** A part is unscrewed from a machine and lifted off. */
export const cue: Cue = {
  parts: [
    { recording: 'nut', after: 0, level: 0.38, rate: 1.12 },
    { recording: 'nut', after: 0.2, level: 0.38, rate: 1.18 },
    { recording: 'remove', after: 0.45, level: 0.5, rate: 1.1 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
};
