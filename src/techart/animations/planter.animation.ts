/**
 * The star slides to the lane where the next tree belongs, comes down with a turn of half a point,
 * and lets the lowest fir go. Then it turns on and rises, and all firs grow into the next size.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** The model is built from the same numbers. In metres. */
export const STAR = {
  points: 5,
  /** From the hub to the pins that the firs stand on. */
  reach: 1.25,
  /** Height of the hub at rest, and the lowest it goes: there the collars sit on the frame. */
  hub: 2.7,
  low: 1.55,
  /** The star stops this far above the land, because its tip is lower than its pins. The fir hops down. */
  hop: 0.2,
  /** How tall the fir of the scenery is. */
  fir: 1.89,
};
/**
 * How tall the fir on each point is at rest, clockwise from the top. The third point has just
 * planted, the fourth is next. The top one has to stay under the ceiling, and a ready one under the shaft.
 */
export const FIRS = [0.64, 0.6, 0.42, 1.02, 1.02];
const JUST_PLANTED = 2;
const NEXT = 3;

const STEP = (Math.PI * 2) / STAR.points;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** 0 to 1 at contact, and faster all the way. */
const fall = ({ beat, striking }: AnimationInput): number => striking * clamp((beat - 0.5) / 0.5) ** 2;
/** 0 at contact, 1 once back up. */
const lifted = ({ sinceStrike, cellsSinceStrike }: AnimationInput): number => smooth(Math.max(sinceStrike / 0.7, cellsSinceStrike / 2.2));
/** 1 at contact, 0 at rest. */
const down = (input: AnimationInput): number => 1 - lifted(input) * (1 - fall(input));
/** Half steps from rest: 1 when a fir touches the land, -1 in the same place once it is gone, for the next point is then the one that counts. */
const turn = (input: AnimationInput): number => {
  const f = fall(input);
  return f - (1 - lifted(input)) * (1 - f);
};
/**
 * Across the strip to the next spot. It leaves the middle only on the way down, because higher up the
 * firs would meet the lamp.
 */
const slide = (input: AnimationInput): number => input.across * smooth(down(input) * 1.4);
/** Height of the hub at contact. */
const lowest = (input: AnimationInput): number => Math.max(STAR.low, input.rise + STAR.reach + STAR.hop);

const fir = (i: number) => {
  const rest = Math.PI / 2 - i * STEP;
  const before = i === JUST_PLANTED ? 0 : FIRS[(i + 1) % STAR.points]! / FIRS[i]!;
  return (pose: PartPose, input: AnimationInput): void => {
    // Round with its point, but always upright.
    const angle = rest + (turn(input) * STEP) / 2;
    pose.position.x = STAR.reach * (Math.cos(angle) - Math.cos(rest));
    pose.position.y = STAR.reach * (Math.sin(angle) - Math.sin(rest));
    pose.position.z = slide(input);
    pose.scale.setScalar(Math.max(0.001, before + (1 - before) * smooth(input.charge)));
    // The star stops short of the land, and the fir hops down the rest of the way.
    if (i === NEXT) pose.position.y -= (lowest(input) - STAR.reach - input.rise) * smooth(fall(input) * 3 - 2);
  };
};

const animation: Animation = {
  shaft(pose, input) {
    const t = input.sinceStrike;
    pose.position.y = (lowest(input) - STAR.hub) * down(input) + Math.sin(t * 45) * Math.exp(-t * 14) * 0.05;
  },
  star(pose, input) {
    pose.rotation.z = (turn(input) * STEP) / 2;
    pose.position.z = slide(input);
  },
  'fir-0': fir(0),
  'fir-1': fir(1),
  'fir-2': fir(2),
  'fir-3': fir(3),
  'fir-4': fir(4),
};

export default animation;
