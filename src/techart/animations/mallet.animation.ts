/** Half a cell after contact the mallet swings down on its anvil, bounces, and is wound up again before the next blow. */
import type { Animation, AnimationInput } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';

/** The model is built from the same numbers. In metres: from the hinge to the middle of the head, and its size. */
export const HAMMER = { reach: 1.24, long: 0.92, thick: 0.56 };
/** Radians to the right of straight down, where it meets the anvil: at rest, and how much further it draws back before the blow. */
export const COCKED = 1.02;
const BACK = 0.12;
/** Cells after contact at which it lands. Blow and knock take turns, at any speed. The sound counts the same. */
export const LANDS = 0.5;
/** Seconds that it takes to draw back and fall, and to come up again. On a fast strip it has less. */
const FALLS = 0.36;
const RISES = 0.45;

/** What the machine has set last gives a start when the mallet lands: how high in metres, and for how many seconds. */
const START = { height: 0.05, seconds: 0.15 };

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** Seconds since the mallet came down after the last blow. Negative while it is still to come. */
const sinceLanded = ({ sinceStrike, cellsSinceStrike }: AnimationInput): number =>
  (cellsSinceStrike < LANDS ? -1 : sinceStrike * (1 - LANDS / cellsSinceStrike));

/** How far what was set last is off the ground, in metres. */
export function startOf(input: AnimationInput): number {
  const t = sinceLanded(input) / START.seconds;
  return t <= 0 || t >= 1 ? 0 : START.height * 4 * t * (1 - t);
}

const animation: Animation = {
  ...nuts,
  hammer(pose, input) {
    pose.rotation.z = angleOf(input) - COCKED;
  },
};

/** Radians from straight down. */
function angleOf(input: AnimationInput): number {
  const { cellsSinceStrike, speed } = input;
  if (cellsSinceStrike < LANDS) {
    const left = (LANDS - cellsSinceStrike) / Math.max(speed, 1e-3);
    const t = clamp(1 - left / Math.min(FALLS, LANDS / Math.max(speed, 1e-3)));
    const back = smooth(t / 0.45);
    const fall = clamp((t - 0.4) / 0.6) ** 2;
    return (COCKED + BACK * back) * (1 - fall);
  }
  // It is up again after half a cell at the latest.
  const since = sinceLanded(input);
  const up = Math.max(smooth((since - 0.1) / RISES), smooth((cellsSinceStrike - LANDS) / LANDS));
  const bounce = 0.22 * Math.abs(Math.sin(since * 20)) * Math.exp(-since * 12);
  return COCKED * up + bounce * (1 - up);
}

export default animation;
