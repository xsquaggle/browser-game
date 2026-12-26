import type { Cue } from '../sound.ts';

/** The player has called for the station: two calm strokes of a small bell, at once. Close to the ear wherever the camera is. */
export const cue: Cue = {
  level: 0.6,
  channel: 'effects',
  place: 'page',
  parts: [
    { recording: 'station-bell', after: 0, level: 1 },
    { recording: 'station-bell', after: 0.7, level: 0.85 },
  ],
  makeRoom: 1.6,
};
