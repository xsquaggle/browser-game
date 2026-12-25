/** One cell after contact the mallet comes down, bounces, and is wound up again. */
import type { Animation } from '../animation.ts';

/** The model is built from the same numbers. In metres: from the hinge to the middle of the head, and its size. */
export const HAMMER = { reach: 1.5, long: 0.92, thick: 0.56 };
/** Radians from upright: at rest, drawn back before the blow, and lying on the anvil. */
const REST = 0.13;
const BACK = -0.05;
const BLOW = Math.PI / 2;
/** Cells after contact at which it lands. */
export const LANDS = 1;
/** Seconds that it falls, bounces, and takes to come up. */
const FALLS = 0.2;
const RISES = 0.42;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

const animation: Animation = {
  hammer(pose, { sinceStrike, cellsSinceStrike, speed }) {
    // Seconds until it lands, and below 0 since then.
    const left = cellsSinceStrike < LANDS ? (LANDS - cellsSinceStrike) / Math.max(0.1, speed) : 0;
    const since = sinceStrike - (sinceStrike * LANDS) / Math.max(LANDS, cellsSinceStrike);
    if (left > 0) {
      const back = smooth((FALLS * 2 - left) / FALLS);
      const fall = clamp((FALLS - left) / FALLS) ** 2.2;
      pose.rotation.z = REST + (BACK - REST) * back * (1 - fall) + (BLOW - REST) * fall;
      return;
    }
    const bounce = 0.16 * Math.abs(Math.sin(since * 22)) * Math.exp(-since * 14);
    const up = smooth((since - 0.12) / RISES);
    pose.rotation.z = BLOW - bounce - (BLOW - REST) * up;
  },
};

export default animation;
