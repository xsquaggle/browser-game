/**
 * The roll thins and its axle sinks with it, because it lies on the strip. `amount` is the share
 * of the paper that is left. It has to be smooth between ticks, since the roll turns by it.
 * `sinceStrike` is how long ago the bell on its stand began to ring.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** As in src/models/parts/roll-measures.ts, which a test compares. */
export const FULL = 3.6;
export const CORE = 1;
/** Metres of paper on a new roll: 420 sections. */
const LENGTH = 1680;

/** As in src/models/parts/roll-measures.ts: how far the hammer stands off at rest. */
export const HAMMER_SET = 0.36;
/** One round of the bell, as it was recorded: the sound `warning` strikes this often, this many seconds apart. */
const STROKES = 6;
const EVERY = 0.304;
/** How far a stroke pushes the bell, in radians, and how fast that dies away. Strokes come in time with its swing. */
const PUSH = 0.045;
const CALMS = 2.2;

/** How far the hammer is from the bell: 0 where it touches, 1 at rest. */
function off(since: number): number {
  const last = (STROKES - 1) * EVERY;
  if (since < 0) return 1;
  if (since >= last) return 1 - (1 - Math.min(1, (since - last) / 0.5)) ** 2;
  // It jumps back from the bell and is thrown at it again.
  return Math.sin(((since / EVERY) % 1) * Math.PI) * 0.9;
}

/** Every stroke pushes the bell away from the hammer, and it swings on. */
function swing(since: number): number {
  let angle = 0;
  for (let i = 0; i < STROKES; i++) {
    const after = since - i * EVERY;
    if (after > 0) angle -= PUSH * Math.exp(-CALMS * after) * Math.sin((after / EVERY) * Math.PI * 2);
  }
  return angle;
}

export const radius = (left: number): number => Math.sqrt(CORE ** 2 + Math.max(0, Math.min(1, left)) * (FULL ** 2 - CORE ** 2));

/** Paper that unwinds from a spiral turns it by the change in radius over the thickness of a layer. */
const turned = (left: number): number => {
  const layer = (Math.PI * (FULL ** 2 - CORE ** 2)) / LENGTH;
  return (((2 * Math.PI) / layer) * (FULL - radius(left))) % (Math.PI * 2);
};

const sink = (pose: PartPose, { amount }: AnimationInput): void => {
  pose.position.y = radius(amount);
};

const animation: Animation = {
  bearings: sink,
  paper(pose, input) {
    sink(pose, input);
    pose.rotation.z = turned(input.amount);
    // An empty roll leaves the bare core, so the paper slips inside it.
    const size = input.amount > 0 ? radius(input.amount) / FULL : 0.2;
    pose.scale.set(size, size, 1);
  },
  spindle(pose, input) {
    sink(pose, input);
    pose.rotation.z = turned(input.amount);
  },
  bell(pose, { sinceStrike }) {
    if (sinceStrike < 10) pose.rotation.z = swing(sinceStrike);
  },
  hammer(pose, { sinceStrike }) {
    pose.rotation.z = HAMMER_SET * (off(sinceStrike) - 1);
  },
};

export default animation;
