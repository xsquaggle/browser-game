/**
 * `amount` is 1 at the moment that a coin lands and fades to 0: the arm gives way. `working` is 1 while the arm is held
 * out. On its way to 0 it reaches out a little further first, and then slips into its porthole.
 */
import type { Animation } from '../../animation.ts';

/** How long the arm still is. */
function length(out: number): number {
  const gone = 1 - Math.max(0, Math.min(1, out));
  return Math.max(1e-3, 1 + 0.6 * gone - 1.6 * gone ** 2.4);
}

export default {
  arm(pose, { amount, working }) {
    const long = length(working);
    pose.scale.set(long, Math.min(1, long), Math.min(1, long));
    pose.rotation.z = 0.12 * amount;
  },
} satisfies Animation;
