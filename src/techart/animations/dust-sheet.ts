/**
 * How every dust sheet comes off, for the animation files of the single ones. The cloth lifts a
 * little, drops around the machine into a heap, and is pulled away to the left before it can lie
 * on the land. `amount` counts from covered to gone, evenly, over about a second.
 */
import type { Animation } from '../animation.ts';

/** The hem hangs about this far under the origin. */
const HEM = -1.8;

const ease = (t: number): number => t * t * (3 - 2 * t);
const part = (amount: number, from: number, to: number): number => Math.max(0, Math.min(1, (amount - from) / (to - from)));

export const comesOff: Animation = {
  sheet(pose, { amount }) {
    const lift = Math.sin(part(amount, 0, 0.2) * Math.PI) * 0.35;
    const fall = part(amount, 0.16, 0.62) ** 2;
    const pull = ease(part(amount, 0.56, 1));
    // What is lost in height goes into width.
    const height = 1 - fall * 0.86;
    pose.scale.set((1 + fall * 0.12) * (1 - pull * 0.97), height * (1 - pull * 0.6), (1 + fall * 0.08) * (1 - pull * 0.9));
    pose.position.set(-pull * 6.5, HEM * (1 - height) + lift - pull * pull * 1.2, 0);
    pose.rotation.set(0, pull * 0.5, Math.sin(fall * Math.PI) * 0.05 + pull * 0.25);
  },
};
