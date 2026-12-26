/** The ropes are as long as the eyes at their ends hang low. At `amount` 1 they hang so many metres over their place, and at 0 they are there. */
import type { Animation } from '../animation.ts';

/** As in src/models/mountain-ropes.model.ts, from the roof to the eyes. */
const LENGTH = 27.3;
export const HOISTED = 44;

const animation: Animation = {
  ropes(pose, { amount }) {
    pose.scale.y = Math.max(0.01, LENGTH - HOISTED * amount - 1);
  },
  eyes(pose, { amount }) {
    pose.position.y = HOISTED * amount;
  },
};

export default animation;
