/** All four of the governor's wheels. `travel` counts what the wheel's own teeth let through. */
import type { AnimationInput, PartPose } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

export const wheel = {
  wheel(pose: PartPose, { travel }: AnimationInput): void {
    pose.rotation.z = turned(travel, TURNS.cross);
  },
};
