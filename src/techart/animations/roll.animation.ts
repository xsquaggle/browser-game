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

/** As in src/models/parts/roll-measures.ts: how far the hammer stands off at rest, and how far the rod goes down. */
export const HAMMER_SET = 0.5;
export const TRIP_DROP = 0.16;
/** The bell first rings with this much left. */
const RED_MARK = 0.25;
/** How far off the hammer stands once the rod is down, as a share of its place at rest. */
const READY = 0.25;
/** One round of the bell, as it was recorded: the sound `warning` strikes this often, this many seconds apart. */
const STROKES = 6;
const EVERY = 0.304;
/** How far a stroke pushes the bell, in radians, and how fast that dies away. Strokes come in time with its swing. */
const PUSH = 0.07;
const CALMS = 2.2;

/** How far the pointer has pushed the rod down, 0 to 1. It is all the way down when the bell begins to ring. */
const tripped = (left: number): number => Math.max(0, Math.min(1, (radius(RED_MARK) + TRIP_DROP - radius(left)) / TRIP_DROP));

/** How far the hammer is from the bell: 0 where it touches, 1 at rest. The rod brings it close, so that the first stroke is short. */
function off(since: number, left: number): number {
  const rest = 1 - (1 - READY) * tripped(left);
  const last = (STROKES - 1) * EVERY;
  if (since >= last) return rest * (1 - (1 - Math.min(1, (since - last) / 0.5)) ** 2);
  // It jumps back from the bell and is thrown at it again.
  return Math.sin(((since / EVERY) % 1) * Math.PI) * 0.85;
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
  trip(pose, { amount }) {
    pose.position.y = -TRIP_DROP * tripped(amount);
  },
  hammer(pose, { sinceStrike, amount }) {
    pose.rotation.z = HAMMER_SET * (off(sinceStrike, amount) - 1);
  },
};

export default animation;
