/** Goes round once in every section. The cams push the hammer up and let it drop in time with the sound. */
import type { Animation } from '../../animation.ts';
import { CLACK_TURN, clackLift } from '../../clack.ts';
import { HAMMER } from '../../drive.ts';

export default {
  wheel(pose, { travel }) {
    pose.rotation.z = -((travel % CLACK_TURN) / CLACK_TURN) * Math.PI * 2;
  },
  hammer(pose, { travel }) {
    pose.rotation.z = Math.asin((clackLift(travel % CLACK_TURN) * HAMMER.lift) / HAMMER.tail);
  },
} satisfies Animation;
