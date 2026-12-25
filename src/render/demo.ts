import type { AnimationInput } from '../techart/animation.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';
import { idleInput } from './motion.ts';

/** Cells per second, 60 on the player's dial. */
const SPEED = 8;
/** A strike on every second cell, which leaves time to see the tool go back. */
const EVERY = 2;
/** Metres from the middle to where each strike in turn sets something down, like the lanes on a strip. */
const LANES = [0, -1.8, 0.9, 1.8, -0.9];
/** Of the time between two strikes, the share that a machine needs to be ready again. */
const READY = 0.8;
/** Seconds that a passenger shows each mood for. */
const MOOD_SECONDS = 4;
const moods = Object.keys(MOODS) as Mood[];

/** What a machine or fixture would be doing `seconds` into a steady run. For looking at models. */
export function demoInput(seconds: number): AnimationInput {
  const travel = seconds * SPEED;
  const cellsSinceStrike = travel % EVERY;
  const turn = Math.floor(seconds / MOOD_SECONDS);
  const beat = travel % 1;
  const strikes = Math.floor(travel / EVERY);
  // In the beat that ends in a strike the tool moves on to the next spot.
  const next = cellsSinceStrike >= EVERY - 1 ? Math.min(1, beat * 2) : 0;
  const [from, to] = [LANES[strikes % LANES.length]!, LANES[(strikes + 1) % LANES.length]!];
  return {
    ...idleInput(),
    time: seconds,
    travel,
    speed: SPEED,
    beat,
    striking: cellsSinceStrike >= EVERY - 1 ? 1 : 0,
    sinceStrike: cellsSinceStrike / SPEED,
    cellsSinceStrike,
    strikes,
    charge: Math.min(1, cellsSinceStrike / (EVERY * READY)),
    working: 1,
    // The gallery has no hills, so nothing here rises.
    across: from + (to - from) * next * next * (3 - 2 * next),
    // Up and down again every eight seconds.
    amount: 0.5 - 0.5 * Math.cos((seconds * Math.PI) / 4),
    mood: moods[turn % moods.length]!,
    moodBefore: moods[Math.max(0, turn - 1) % moods.length]!,
    sinceMood: seconds % MOOD_SECONDS,
  };
}
