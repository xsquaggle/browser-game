/** Rollers under the big wheels. `amount` lets the train go: 0 holds it up, at 1 they have sunk and the rails have met over them. */
import type { Animation, AnimationInput, PartPose } from '../../animation.ts';
import { rolled } from '../../animation.ts';
import { ROLLER } from '../../drive.ts';

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
/** First the rollers go, and take the weight off the wheels. Then the rails come. */
const sunk = ({ amount }: AnimationInput): number => -ROLLER.sinks * smooth(amount / 0.5);

function roller(pose: PartPose, input: AnimationInput): void {
  pose.rotation.z = rolled(input.amount > 0 ? 0 : input.travel, ROLLER.radius);
  pose.position.y = sunk(input);
}

/** They slide out of the ends of the rails on either side, once the rollers are out of the way. */
function rails(pose: PartPose, { amount }: AnimationInput): void {
  const out = smooth((amount - 0.5) / 0.5);
  if (out > 0) pose.scale.x = out;
  else pose.scale.setScalar(0.0001);
}

export default {
  cradle(pose, input) {
    pose.position.y = sunk(input);
  },
  'roller-1': roller,
  'roller-2': roller,
  'rails-left': rails,
  'rails-right': rails,
} satisfies Animation;
