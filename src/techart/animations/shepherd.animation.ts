/**
 * The crook bows until the sheep hangs just above the land, and the sling opens. On the way back up
 * the sling closes, and a new sheep swells inside it.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** From the shaft to the eye of the crook: how far, at which angle at rest, and where the shaft is. */
const REACH = Math.hypot(2.68, 0.7);
const HELD = Math.atan2(0.7, 2.68);
const SHAFT = { x: -1.5, y: 2.44, z: -1.5 };
/** From the eye down to the feet of the sheep. */
const DROP = 1.08;
/** Height of the eye over the land when it lets go: the sheep in its sling, and a hand's breadth. */
const LETS_GO = DROP + 0.35;
/** How far the sling swings forward with the land, in radians. */
const SWAY = 0.17;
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
  const low = Math.asin(Math.max(-0.95, (LETS_GO + input.rise - SHAFT.y) / REACH)) - HELD;
  const jolt = 0.05 * Math.max(0, 1 - input.sinceStrike * 7) ** 2;
  return low * down(input) - jolt;
};

/** 0 closed, 1 let go. Half open at contact, and closed again on the way up. */
const open = ({ beat, striking, sinceStrike, charge }: AnimationInput): number =>
  Math.max(0.5 * striking * smooth((beat - 0.9) / 0.1), smooth(0.5 + sinceStrike * 8) * (1 - smooth((charge - 0.34) / 0.14)));

/** Where the feet of the sheep are at contact, over land that lies `rise` high. In metres from the middle of the bay. */
export const letsGoAt = (rise: number) => ({ x: SHAFT.x + Math.sqrt(REACH ** 2 - (LETS_GO + rise - SHAFT.y) ** 2) + DROP * Math.sin(SWAY), z: SHAFT.z });

const animation: Animation = {
  crook(pose, input) {
    pose.rotation.z = swing(input);
  },
  sling(pose, input) {
    // It hangs straight, swings forward with the land, and rocks for a while once the sheep has left.
    const sway = falling(input) + Math.cos(input.sinceStrike * 11) * Math.exp(-input.sinceStrike * 3.2);
    pose.rotation.z = SWAY * Math.min(1, sway) - swing(input);
  },
  'band-front'(pose, input) {
    pose.rotation.x = -OPEN * open(input);
  },
  'band-back'(pose, input) {
    pose.rotation.x = OPEN * open(input);
  },
  sheep(pose, { charge, sinceStrike }) {
    // Gone at contact, when the one on the land appears in its place.
    const t = clamp((charge - 0.44) / 0.2) - 1;
    const size = sinceStrike > 1e5 ? 1 : Math.max(1e-4, 1 + t * t * (2.2 * t + 1.2));
    pose.scale.setScalar(size);
    pose.position.y = 0.53 * (1 - size);
  },
};

export default animation;
