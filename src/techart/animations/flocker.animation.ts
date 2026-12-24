/**
 * The tongs punch the bells down onto the land and fold them up again. At contact the clappers hit,
 * the bells swing on, and the grass in their mouths stays behind on the hills. It grows back as fast
 * as the machine gets ready, so a bell without grass is one that will let the next cell pass.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** The lazy tongs. The model is built from the same numbers. */
export const TONGS = {
  /** Height of the pins at the ridge, and of those on the yoke at rest. */
  top: 4.34,
  hung: 4.2,
  /** From pin to pin along one bar. */
  bar: 1.75,
};
/** From rest down to the land. Each bell stops just clear of the tallest hill that its mouth can meet. */
const DROP = 1.52;
/** How far the blades slide up into the bells, out of sight. */
const SHEATHED = 0.2;
/** How fast the bells and clappers swing, in radians a second. */
const PEAL = 9;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** 0 to 1 at contact, and faster all the way. */
const fall = ({ beat, striking }: AnimationInput): number => striking * clamp((beat - 0.58) / 0.42) ** 2;
/** 0 at contact, 1 once folded up. A slow strip leaves time for it, and a fast one may not outrun it. */
const lifted = ({ sinceStrike, cellsSinceStrike }: AnimationInput): number => smooth(Math.max(sinceStrike / 0.6, cellsSinceStrike / 2.2));
const drop = (input: AnimationInput): number => DROP * (1 - lifted(input) * (1 - fall(input)));
/** How strongly a blow still rings. It is gone before the next one lands. */
const ringing = (input: AnimationInput, fade: number): number => Math.exp(-input.sinceStrike * fade) * (1 - fall(input));

const spread = (input: AnimationInput): number =>
  Math.asin((TONGS.top - TONGS.hung + drop(input)) / TONGS.bar) - Math.asin((TONGS.top - TONGS.hung) / TONGS.bar);

const animation: Animation = {
  bells(pose, input) {
    const t = input.sinceStrike;
    // The jolt of the blow, then the swing. The yoke twists a little, so that the bells swing one after another.
    pose.position.y = -drop(input) + Math.sin(t * 45) * ringing(input, 14) * 0.05;
    pose.rotation.z = Math.sin(t * PEAL) * ringing(input, 2.2) * 0.17;
    pose.rotation.y = Math.sin(t * PEAL * 1.3) * ringing(input, 2.2) * 0.07;
  },
  grass(pose, { charge }) {
    pose.position.y = SHEATHED * (1 - smooth(charge * 1.25 - 0.25));
  },
  clappers(pose, input) {
    // They fly ahead of the bells and strike on the side the strip moves to.
    const f = fall(input);
    pose.rotation.z = 0.42 * (Math.cos(input.sinceStrike * PEAL) * ringing(input, 1.6) + f);
  },
  'tongs-a'(pose, input) {
    pose.position.y = -drop(input) / 2;
    pose.rotation.z = spread(input);
  },
  'tongs-b'(pose, input) {
    pose.position.y = -drop(input) / 2;
    pose.rotation.z = -spread(input);
  },
};

export default animation;
