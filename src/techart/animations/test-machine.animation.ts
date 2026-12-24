/** NEUTRAL TEST ANIMATION. Delete along with the test machine. */
import type { Animation } from '../animation.ts';

const animation: Animation = {
  hammer(pose, { beat, striking, sinceStrike, cellsSinceStrike }) {
    // Down just before contact, then back up, however fast the strip runs.
    const fall = striking * Math.max(0, (beat - 0.7) / 0.3) ** 2;
    const back = Math.min(1, Math.max(sinceStrike / 0.3, cellsSinceStrike / 0.6));
    pose.position.y = -1.6 * Math.max(fall, 1 - back);
  },
};

export default animation;
