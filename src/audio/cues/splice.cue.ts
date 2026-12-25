import type { Cue, CuePart } from '../sound.ts';

/** The needle is through the land after 0.3 seconds, and makes nine stitches at this distance. */
const FIRST = 0.3;
const APART = 0.085;

const stitches = Array.from({ length: 9 }, (_, i): CuePart => ({
  recording: 'splice',
  after: FIRST + i * APART,
  level: 1.6,
  // Short, or they run into each other.
  lasts: 0.05,
  rate: i % 2 === 0 ? 1 : 1.12,
}));

/** The needle comes down and stitches the tail to the head. */
export const cue: Cue = {
  parts: [
    { recording: 'gear-out', after: 0, level: 0.35, rate: 0.9 },
    // It has the whole hall to itself, so a needle alone would be lost: canvas and iron give it weight.
    { recording: 'crimper', after: FIRST, level: 0.9, rate: 0.7, lasts: 0.12 },
    { recording: 'gear-in', after: FIRST, level: 0.6, rate: 0.75, lasts: 0.12 },
    ...stitches,
  ],
  level: 1,
  channel: 'effects',
  place: 'shed',
  makeRoom: 4,
  then: { cue: 'nets', after: 2.4 },
};
