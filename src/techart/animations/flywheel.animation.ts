/** The wheel turns as fast as it is full, and its weights show how full that is, also when it is too fast to see. */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';

/** The model is built from the same numbers. In metres: the rim, and how far out a weight sits when the wheel is empty and full. */
export const WHEEL = { radius: 0.86, spokes: 3, empty: 0.17, full: 0.43 };
/** How much bigger a weight is than the nut that it is made from: across the spoke, along it, and to the front. */
const WEIGHT = [1.8, 1.15, 1] as const;

/** Each blow takes some of the swing, so the weights twitch inwards. */
function weight(pose: PartPose, { stored, sinceStrike }: AnimationInput): void {
  const twitch = 0.35 * Math.max(0, 1 - sinceStrike * 5) ** 2;
  pose.position.y = WHEEL.empty + (WHEEL.full - WHEEL.empty) * stored * (1 - twitch);
  pose.scale.set(...WEIGHT);
}

const animation: Animation = {
  ...nuts,
  wheel(pose, { spun }) {
    pose.rotation.z = -spun;
  },
  'weight-0': weight,
  'weight-1': weight,
  'weight-2': weight,
};

export default animation;
