/** The heap rises in the Pit by the share of the roll that has gone into it. */
import type { Animation } from '../animation.ts';

/** The heap's own height, and how much of it shows over the floor before anything has fallen. */
const HEIGHT = 9.8;
const START = 0.9;

const animation: Animation = {
  heap(pose, { amount }) {
    const share = Math.max(0, Math.min(1, amount));
    // It spreads as it grows, so the last metres are slower than the first.
    pose.position.y = START - HEIGHT + (HEIGHT - START) * Math.sqrt(share);
  },
};

export default animation;
