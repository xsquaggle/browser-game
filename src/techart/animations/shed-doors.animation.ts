/** Both leaves swing outwards, slowly at first, because they are heavy and have not moved for years. */
import type { Animation } from '../animation.ts';

const OPEN = (100 * Math.PI) / 180;

const swing = (amount: number): number => {
  const t = Math.max(0, Math.min(1, amount));
  return OPEN * t * t * (3 - 2 * t);
};

const animation: Animation = {
  'near-leaf'(pose, { amount }) {
    pose.rotation.y = swing(amount);
  },
  'far-leaf'(pose, { amount }) {
    pose.rotation.y = -swing(amount);
  },
  // Once there is something to see outside, the light in the gap has done its work.
  daylight(pose, { amount }) {
    if (amount > 0.01) pose.scale.setScalar(0);
  },
};

export default animation;
