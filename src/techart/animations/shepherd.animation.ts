/**
 * The crook slides to the lane where the next sheep belongs, tips over, and lets go just above
 * the land. On the way back up a new sheep springs into the open sling, which closes round it.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** From the shaft to the eye of the crook: how far, at which angle at rest, and the shaft's height. */
const REACH = Math.hypot(1.34, 0.68);
const HELD = Math.atan2(0.68, 1.34);
const SHAFT = 2.46;
/** Height of the eye over the land when it lets go: the sheep in its sling, and a hand's breadth. */
const LETS_GO = 1.08 + 0.35;
/** How far each half of the sling swings aside. */
const OPEN = 0.75;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

const falling = ({ beat, striking }: AnimationInput): number => striking * clamp((beat - 0.25) / 0.72) ** 2;

/** 0 held up, 1 at the land. */
const down = (input: AnimationInput): number => {
  const { sinceStrike, charge } = input;
  const back = Math.max((sinceStrike - 0.07) / 0.55, (charge - 0.1) / 0.45);
  return Math.max(falling(input), 1 - smooth(back));
};

const swing = (input: AnimationInput): number => {
  const low = Math.asin(Math.max(-0.95, (LETS_GO + input.rise - SHAFT) / REACH)) - HELD;
  const jolt = 0.05 * Math.max(0, 1 - input.sinceStrike * 7) ** 2;
  return low * down(input) - jolt;
};

/** 0 closed, 1 let go. Opens at contact, and closes once it is up again. */
const open = ({ sinceStrike, charge }: AnimationInput): number => smooth(sinceStrike / 0.07) * (1 - smooth((charge - 0.62) / 0.16));

const animation: Animation = {
  crook(pose, input) {
    pose.position.z = input.across;
    pose.rotation.z = swing(input);
  },
  sling(pose, input) {
    // It hangs straight, swings forward with the land, and rocks for a while once the sheep has left.
    const sway = falling(input) + Math.cos(input.sinceStrike * 11) * Math.exp(-input.sinceStrike * 3.2);
    pose.rotation.z = 0.17 * Math.min(1, sway) - swing(input);
  },
  'band-front'(pose, input) {
    pose.rotation.x = -OPEN * open(input);
  },
  'band-back'(pose, input) {
    pose.rotation.x = OPEN * open(input);
  },
  sheep(pose, { sinceStrike, charge }) {
    // Gone at contact, when the one on the land appears in its place.
    if (sinceStrike > 1e5) return;
    const t = clamp((charge - 0.58) / 0.22) - 1;
    pose.scale.setScalar(Math.max(1e-4, 1 + t * t * (2.6 * t + 1.6)));
  },
};

export default animation;
