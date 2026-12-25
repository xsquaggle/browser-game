/** Half a cell after contact the mallet comes down, bounces, and is wound up again before the next blow. */
import type { Animation } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';

/** The model is built from the same numbers. In metres: from the hinge to the middle of the head, and its size. */
export const HAMMER = { reach: 1.5, long: 0.92, thick: 0.56 };
/** Radians: how far it draws back before the blow, and how far from upright it lies on the anvil. */
const BACK = 0.24;
const BLOW = Math.PI / 2;
/** Cells after contact at which it lands. Blow and knock take turns, at any speed. The sound counts the same. */
export const LANDS = 0.5;
/** Seconds that it takes to draw back and fall, and to come up again. On a fast strip it has less. */
const FALLS = 0.36;
const RISES = 0.45;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

const animation: Animation = {
  ...nuts,
  hammer(pose, { sinceStrike, cellsSinceStrike, speed, lean }) {
    if (cellsSinceStrike < LANDS) {
      const falls = Math.min(FALLS, LANDS / Math.max(speed, 1e-3));
      const t = clamp(1 - (LANDS - cellsSinceStrike) / Math.max(speed, 1e-3) / falls);
      const back = smooth(t / 0.55);
      const fall = clamp((t - 0.45) / 0.55) ** 2;
      pose.rotation.z = lean - BACK * back * (1 - fall) + (BLOW - lean) * fall;
      return;
    }
    // Seconds since it landed. It is up again after half a cell at the latest.
    const since = sinceStrike * (1 - LANDS / cellsSinceStrike);
    const up = Math.max(smooth((since - 0.1) / RISES), smooth((cellsSinceStrike - LANDS) / LANDS));
    const bounce = 0.16 * Math.abs(Math.sin(since * 22)) * Math.exp(-since * 14);
    pose.rotation.z = BLOW - (BLOW - lean) * up - bounce * (1 - up);
  },
};

export default animation;
