/**
 * The star slides to the lane where the next tree belongs, comes down with a turn of half a point,
 * and lets the lowest tree go. Then it turns on and rises, and all trees grow into the next size.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

/** The model is built from the same numbers. In metres. */
export const STAR = {
  points: 5,
  /** From the hub to the pins that the trees stand on. */
  reach: 1.25,
  /** Height of the hub at rest, and the lowest it goes: there the collars sit on the frame. */
  hub: 2.7,
  low: 1.55,
  /** The star stops this far above the land, because its tip is lower than its pins. The tree hops down. */
  hop: 0.2,
};
/**
 * How far the tree in each place is grown at rest, clockwise from the top. In the third place one has just
 * been planted, and the fourth is next. The top one has to stay under the ceiling, and a ready one under the shaft.
 */
export const GROWN = [0.63, 0.59, 0.41, 1, 1];
const JUST_PLANTED = 2;
const NEXT = 3;
/** Young trees are stockier than old ones, the smallest most of all. They read better from across the shed. */
export const stocky = (grown: number): number => 1.8 - grown * 0.4;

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
/** Half steps from rest: 1 when a tree touches the land, -1 in the same place once it is gone, for the next point is then the one that counts. */
const turn = (input: AnimationInput): number => {
  const f = fall(input);
  return f - (1 - lifted(input)) * (1 - f);
};
/**
 * Across the strip to the next spot. It leaves the middle only on the way down, because higher up the
 * trees would meet the lamp.
 */
const slide = (input: AnimationInput): number => input.across * smooth(down(input) * 1.4);
/** Height of the hub at contact. */
const lowest = (input: AnimationInput): number => Math.max(STAR.low, input.rise + STAR.reach + STAR.hop);

/** A tree that starts in place `start`. Each strike brings it one place nearer to the land, and round again. */
const tree = (start: number) => {
  const rest = Math.PI / 2 - start * STEP;
  return (pose: PartPose, input: AnimationInput): void => {
    const place = (start + (STAR.points - 1) * input.strikes) % STAR.points;
    // Round with its point, but always upright.
    const angle = Math.PI / 2 - place * STEP + (turn(input) * STEP) / 2;
    pose.position.x = STAR.reach * (Math.cos(angle) - Math.cos(rest));
    pose.position.y = STAR.reach * (Math.sin(angle) - Math.sin(rest));
    pose.position.z = slide(input);
    const before = place === JUST_PLANTED ? 0 : GROWN[(place + 1) % STAR.points]!;
    const grown = before + (GROWN[place]! - before) * smooth(input.charge);
    const tall = Math.max(0.001, grown / GROWN[start]!);
    const wide = (tall * stocky(grown)) / stocky(GROWN[start]!);
    pose.scale.set(wide, tall, wide);
    // The star stops short of the land, and the tree hops down the rest of the way.
    if (place === NEXT) pose.position.y -= (lowest(input) - STAR.reach - input.rise) * smooth(fall(input) * 3 - 2);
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
  'tree-0': tree(0),
  'tree-1': tree(1),
  'tree-2': tree(2),
  'tree-3': tree(3),
  'tree-4': tree(4),
};

export default animation;
