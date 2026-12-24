/**
 * The roll thins and its axle sinks with it, because it lies on the strip. `amount` is the share
 * of the paper that is left. It has to be smooth between ticks, since the roll turns by it.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** As in src/models/parts/roll-measures.ts, which a test compares. */
export const FULL = 3.6;
export const CORE = 1;
/** Metres of paper on a new roll: 420 sections. */
const LENGTH = 1680;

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
};

export default animation;
