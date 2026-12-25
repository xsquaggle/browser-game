/** The hook goes down by `amount`, and the ropes pay out with it. */
import type { Animation } from '../animation.ts';

/** As CRANE in src/models/parts/crane-measures.ts. */
export const ARM = 25.6;
export const EYE = 7.4;
export const LIFT = 5.5;
/** From the sling to the wheel in the hook's block. */
const BLOCK = 3.3;

/** How high over its bay a machine hangs. Whoever draws the machine lifts it by this. */
export const raised = (amount: number): number => {
  const t = Math.max(0, Math.min(1, amount));
  // Quick at first, then careful over the last metre.
  return LIFT * (1 - t) ** 2 * (1 + t * 0.6);
};

const animation: Animation = {
  hook(pose, { amount }) {
    pose.position.y = raised(amount);
  },
  ropes(pose, { amount }) {
    pose.scale.y = ARM - EYE - BLOCK - raised(amount);
  },
};

export default animation;
