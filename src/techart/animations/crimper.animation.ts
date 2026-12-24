/**
 * The arms swing the roller down for as long as there is land to crimp, and hold it up
 * otherwise. It turns by one lobe for every four cells, which is one hill, and never slips.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** From holding the roller up to pressing it on the land. */
const SWING = -2 * Math.atan2(1.0, 1.62);
const TURN_PER_CELL = Math.PI / 2 / 4;

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** 0 held up, 1 on the land. It is down just before contact, and waits for four cells before it lifts. */
const down = ({ beat, striking, cellsSinceStrike }: AnimationInput): number =>
  Math.max(striking * smooth((beat - 0.25) / 0.65), 1 - smooth((cellsSinceStrike - 4) / 2));

/** The jolt of a lobe that bites, gone a sixth of a second later. */
const jolt = ({ sinceStrike }: AnimationInput): number => Math.max(0, 1 - sinceStrike * 6) ** 2 * 0.035;

const swing = (input: AnimationInput): number => SWING * down(input) + jolt(input);
const spin = ({ travel }: AnimationInput): number => (travel * TURN_PER_CELL) % (Math.PI * 2);

const animation: Animation = {
  arms(pose, input) {
    pose.rotation.z = swing(input);
  },
  'upper-roller'(pose, input) {
    pose.rotation.z = spin(input) - swing(input);
  },
  'lower-roller'(pose, input) {
    // Half a lobe out, so that its lobes come up into the valleys of the other.
    pose.rotation.z = Math.PI / 4 - spin(input);
  },
};

export default animation;
