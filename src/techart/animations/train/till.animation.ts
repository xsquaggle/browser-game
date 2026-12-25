/** `amount` is 1 at the moment that a coin lands and fades to 0. The arm gives way at the elbow. */
import type { Animation } from '../../animation.ts';

export default {
  forearm(pose, { amount }) {
    pose.rotation.z = 0.11 * amount;
  },
} satisfies Animation;
