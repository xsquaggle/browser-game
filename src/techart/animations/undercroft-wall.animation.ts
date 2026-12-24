/** The wall and the yard on top of it go down through the floor: a jerk, a long glide, and a stop. */
import type { Animation } from '../animation.ts';

/** From the yard to just below the cellar floor. */
export const DROP = 22.7;

/** How far down it is, 0 to 1. The roll's platform goes by the same curve. */
export const sunk = (amount: number): number => {
  const t = Math.max(0, Math.min(1, amount));
  // The first twentieth of the time lets go of the bolts.
  const loose = 0.012 * Math.min(1, t / 0.05);
  const glide = Math.max(0, (t - 0.12) / 0.88);
  return Math.max(loose, glide * glide * (3 - 2 * glide));
};

const animation: Animation = {
  wall(pose, { amount }) {
    pose.position.y = -DROP * sunk(amount);
  },
};

export default animation;
