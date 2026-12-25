/**
 * Once the strip is sewn, the bar lets go of it: the red knobs drop, the two halves of the upper bar
 * fly open, and it falls away from under the strip. `amount` runs from 0, holding on, to 1.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** Seconds in which `amount` runs from 0 to 1. */
export const LETS_GO = 1.2;
const OPEN = 0.13;
/** It hangs there open for a moment, as everything does that is about to fall. */
const FALLS = 0.3;
const PULL = 13;
/** A little past upright, so that it stays open. */
const ANGLE = 1.68;

/** The angle of the levers. They hit their stop, and bounce off it once. */
export function openAt(amount: number): number {
  const t = amount * LETS_GO;
  if (t <= OPEN) return ANGLE * (t / OPEN) ** 2;
  return ANGLE - 0.32 * Math.exp(-11 * (t - OPEN)) * Math.abs(Math.sin(17 * (t - OPEN)));
}

export const fallenAt = (amount: number): number => (PULL / 2) * Math.max(0, amount * LETS_GO - FALLS) ** 2;

const animation: Animation = {
  bar(pose: PartPose, { amount }: AnimationInput) {
    pose.position.y = -fallenAt(amount);
  },
  near(pose: PartPose, { amount }: AnimationInput) {
    pose.rotation.x = openAt(amount);
  },
  far(pose: PartPose, { amount }: AnimationInput) {
    pose.rotation.x = -openAt(amount);
  },
};

export default animation;
