/** `amount` 0 holds the train up. Towards 1 the screw is wound down, two turns, and the head leaves the sill. */
import type { Animation } from '../../animation.ts';
import { JACK } from '../../drive.ts';

export default {
  screw(pose, { amount, phase }) {
    pose.position.y = -JACK.sinks * amount;
    // No two bars point the same way.
    pose.rotation.y = -1.1 + phase * 2.2 + amount * Math.PI * 4;
  },
} satisfies Animation;
