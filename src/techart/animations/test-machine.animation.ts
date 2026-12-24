/** NEUTRAL TEST ANIMATION. Delete along with the test machine. */
import type { Animation } from '../animation.ts';

const animation: Animation = {
  hammer(pose, { sinceStrike }) {
    // Down at the moment of the strike, then back up within a fifth of a second.
    pose.position.y = -1.6 * Math.max(0, 1 - sinceStrike * 5);
  },
};

export default animation;
