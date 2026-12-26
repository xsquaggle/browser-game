/** Only for the model room. In the works the renderer places the arm, the rope and the cart one by one, and uses only the measures. */
import type { Animation } from '../animation.ts';

/** How far under the wheel the ring of the cart stops, when it is up, and how high that ring is over the cart's wheels. In metres. */
export const UP = 0.75;
export const RING = 1.62;

/** The cart comes down by `amount` metres, and swings a little on its rope once it hangs, `sinceStrike` seconds after that. */
const animation: Animation = {
  rope(pose, { amount }) {
    pose.scale.y = UP + amount;
  },
  cart(pose, { amount, sinceStrike }) {
    const sway = 0.09 * Math.exp(-0.9 * sinceStrike) * Math.sin(4.6 * sinceStrike);
    pose.rotation.z = sway;
    pose.position.set(Math.sin(sway) * RING, RING * (1 - Math.cos(sway)) - amount, 0);
  },
};

export default animation;
