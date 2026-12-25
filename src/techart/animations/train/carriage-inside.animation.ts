/** Luggage labels swing on their strings after every knock of the clack wheel, each at its own pace. */
import type { Animation, AnimationInput } from '../../animation.ts';
import { CLACK_CELLS, CLACK_TURN } from '../../clack.ts';

/** Cells in which a swing fades to a third. */
const FADES = 3.4;

/** `takes` is how many cells go by while it swings there and back. */
function swing({ travel, speed }: AnimationInput, takes: number): number {
  let angle = 0;
  for (const at of CLACK_CELLS) {
    // The knock of this turn and that of the one before. Older ones have died away.
    const since = (((travel - at) % CLACK_TURN) + CLACK_TURN) % CLACK_TURN;
    for (const cells of [since, since + CLACK_TURN]) angle += Math.exp(-cells / FADES) * Math.sin((cells / takes) * Math.PI * 2);
  }
  return angle * 0.3 * Math.min(1, speed);
}

export default {
  labels(pose, input) {
    pose.rotation.x = swing(input, 2.4) * 0.6;
  },
  'label-left'(pose, input) {
    pose.rotation.z = -0.08 + swing(input, 2.2);
  },
  'label-right'(pose, input) {
    pose.rotation.z = 0.05 - swing(input, 2.6) * 0.85;
  },
} satisfies Animation;
