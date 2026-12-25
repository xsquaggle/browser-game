/**
 * The hook with its two chains goes down by `amount`, evenly, so that whoever moves the carriages can keep them on it.
 * Below 0 it goes up from there. The clamps are there while it is `working` on two carriages at once. `time` is how
 * many seconds ago it let go: the two chains fall together, knock against each other, and swing out.
 */
import type { Animation } from '../animation.ts';
import { ARM } from './crane.animation.ts';

/** As CARRIAGE_CRANE in src/models/parts/crane-measures.ts: the hook's height at first, and how far it goes down. */
export const FROM = 12.4;
export const DOWN = 7.2;
/** From the hook to the wheel in its block. */
const BLOCK = 3.3;

/** A chain from the hook to its ring: how far apart they are along the train, and how far one is above the other. */
export const CHAIN = { aside: 3, below: 2.7 };
const LENGTH = Math.hypot(CHAIN.aside, CHAIN.below);
const LEAN = Math.atan2(CHAIN.aside, CHAIN.below);
const FALLS = 0.32;
/** They are too thick to hang quite straight side by side. */
const TOUCH = 0.085;

/** The angle between a chain and a plumb line. */
export function leanAt(since: number): number {
  const u = Math.max(0, since) / FALLS;
  if (u < 1) return LEAN + (TOUCH - LEAN) * u * u;
  const after = since - FALLS;
  return TOUCH + 0.2 * Math.exp(-3.2 * after) * Math.abs(Math.sin(6.5 * after));
}

/** How far the hook must have gone up by then, so that their ends slide over the roof and do not go through it. */
export const clearedAt = (since: number): number => (since <= 0 ? 0 : LENGTH * Math.cos(leanAt(Math.min(since, FALLS))) - CHAIN.below);

const animation: Animation = {
  hook(pose, { amount }) {
    pose.position.y = -DOWN * amount;
  },
  left(pose, { time }) {
    pose.rotation.z = LEAN - leanAt(time);
  },
  right(pose, { time }) {
    pose.rotation.z = leanAt(time) - LEAN;
  },
  clamps(pose, { amount, working }) {
    pose.position.y = -DOWN * amount;
    pose.scale.setScalar(working > 0 ? 1 : 0);
  },
  ropes(pose, { amount }) {
    pose.scale.y = ARM - FROM - BLOCK + DOWN * amount;
  },
};

export default animation;
