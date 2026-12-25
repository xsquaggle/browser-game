import type { Animation } from '../animation.ts';

/** `amount` is how far its lid stands open. */
const animation: Animation = {
  lid(pose, { amount }) {
    pose.rotation.x = -0.62 * amount;
  },
};

export default animation;
