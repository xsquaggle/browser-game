import type { Cue } from '../sound.ts';

/** 26 metres of timber stand on the cellar floor, and every hat hops. The heaviest landing before the last scene. */
export const cue: Cue = {
  parts: [
    { recording: 'timber', after: 0, level: 0.95 },
    { recording: 'coupled', after: 0, level: 0.45, rate: 0.6 },
    { recording: 'knock', after: 0.12, level: 0.2, rate: 0.8 },
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
  makeRoom: 2.5,
};
