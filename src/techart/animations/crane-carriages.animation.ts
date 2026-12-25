/** The hook with its two chains goes down by `amount`, evenly, so that whoever moves the carriages can keep them on it. */
import type { Animation } from '../animation.ts';
import { ARM } from './crane.animation.ts';

/** As CARRIAGE_CRANE in src/models/parts/crane-measures.ts: the hook's height at first, and how far it goes down. */
export const FROM = 12.4;
export const DOWN = 7.2;
/** From the hook to the wheel in its block. */
const BLOCK = 3.3;

const animation: Animation = {
  hook(pose, { amount }) {
    pose.position.y = -DOWN * amount;
  },
  ropes(pose, { amount }) {
    pose.scale.y = ARM - FROM - BLOCK + DOWN * amount;
  },
};

export default animation;
