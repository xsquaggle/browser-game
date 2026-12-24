/**
 * The rollers turn with the land, one lobe for every four cells. When the machine
 * strikes, the press jumps as the lobe bites.
 */
import type { Animation, AnimationInput } from '../animation.ts';

const CELLS_PER_LOBE = 4;
const LOBE = (Math.PI * 2) / 5;

/** 1 at the moment of a strike, gone a fifth of a second later. */
const bite = ({ sinceStrike }: AnimationInput): number => Math.max(0, 1 - sinceStrike * 5) ** 2;

const animation: Animation = {
  'upper-roller'(pose, input) {
    pose.rotation.z = ((input.travel / CELLS_PER_LOBE) % 5) * LOBE;
    pose.position.y = bite(input) * 0.08;
  },
  'lower-roller'(pose, input) {
    pose.rotation.z = -((input.travel / CELLS_PER_LOBE) % 5) * LOBE;
  },
  spring(pose, input) {
    pose.position.y = bite(input) * 0.08;
    pose.scale.y = 1 - bite(input) * 0.45;
  },
  'front-screw'(pose, input) {
    pose.rotation.y = -bite(input) * 0.4;
  },
  'back-screw'(pose, input) {
    pose.rotation.y = bite(input) * 0.4;
  },
};

export default animation;
