import type { Cue } from '../sound.ts';

/** A part comes down on a hook and is bolted onto a machine: chain, clunk, two nuts, and the machine shakes itself. */
export const cue: Cue = {
  level: 1,
  parts: [
    { recording: 'crane', after: 0, level: 0.3, rate: 1.4, lasts: 0.42 },
    { recording: 'seat', after: 0.5, level: 0.6 },
    { recording: 'nut', after: 0.7, level: 0.34 },
    { recording: 'nut', after: 0.95, level: 0.4, rate: 0.94 },
    { recording: 'remove', after: 1.35, level: 0.3, rate: 1.2 },
  ],
  channel: 'effects',
  place: 'shed',
};
