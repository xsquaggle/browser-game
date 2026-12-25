/** All four of the wheels that turn the governor. */
import type { AnimationInput, PartPose } from '../animation.ts';
import { TURNS, turned } from '../gearing.ts';

export const wheel = {
  wheel(pose: PartPose, { travel }: AnimationInput): void {
    pose.rotation.z = turned(travel, TURNS.cross);
  },
};
