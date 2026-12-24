import type { AnimationInput } from '../techart/animation.ts';
import { idleInput } from './motion.ts';

/** Cells per second, 60 on the player's dial. */
const SPEED = 8;
/** A strike on every second cell, which leaves time to see the tool go back. */
const EVERY = 2;
/** Of the time between two strikes, the share that a machine needs to be ready again. */
const READY = 0.8;

/** What a machine or fixture would be doing `seconds` into a steady run. For looking at models. */
export function demoInput(seconds: number): AnimationInput {
  const travel = seconds * SPEED;
  const cellsSinceStrike = travel % EVERY;
  return {
    ...idleInput(),
    time: seconds,
    travel,
    speed: SPEED,
    beat: travel % 1,
    striking: cellsSinceStrike >= EVERY - 1 ? 1 : 0,
    sinceStrike: cellsSinceStrike / SPEED,
    cellsSinceStrike,
    charge: Math.min(1, cellsSinceStrike / (EVERY * READY)),
    working: 1,
    // Up and down again every eight seconds.
    amount: 0.5 - 0.5 * Math.cos((seconds * Math.PI) / 4),
  };
}
