/** `amount` is 0 while the train is bolted down, with its wheels just off the rails, and 1 when it really travels. */
import type { Animation, AnimationInput, PartPose } from '../../animation.ts';
import { rolled } from '../../animation.ts';

const RADIUS = 0.46;

/** The train travels to -x, so its wheels turn against those that carry the belt to +x. */
function axle(pose: PartPose, { travel, amount }: AnimationInput): void {
  pose.rotation.z = -rolled(travel * Math.round(amount), RADIUS);
}

export default { 'axle-1': axle, 'axle-2': axle } satisfies Animation;
