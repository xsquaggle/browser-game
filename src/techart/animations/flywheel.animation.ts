/** The wheel turns as fast as it is full, and its weights show how full that is, also when it is too fast to see. */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** The model is built from the same numbers. In metres. */
export const WHEEL = { radius: 0.86, spokes: 3, weight: 0.17, in: 0.33, out: 0.57 };

const weight = (i: number) => {
  const angle = (i / WHEEL.spokes) * Math.PI * 2;
  return (pose: PartPose, { stored }: AnimationInput): void => {
    const out = WHEEL.in + (WHEEL.out - WHEEL.in) * stored;
    pose.position.set(-Math.sin(angle) * out, Math.cos(angle) * out, 0);
  };
};

const animation: Animation = {
  wheel(pose, { spun }) {
    pose.rotation.z = -spun;
  },
  'weight-0': weight(0),
  'weight-1': weight(1),
  'weight-2': weight(2),
};

export default animation;
