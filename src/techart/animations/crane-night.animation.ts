/**
 * The arm goes down by `amount`, evenly, so that whoever moves the carriage can keep it there, and the plate has
 * turned by half a turn at `working` 1, against the clock as the audience sees it. `time` is how many seconds ago it
 * let go: the two claws slide apart, off the edges of the carriage.
 */
import type { Animation } from '../animation.ts';
import { ARM } from './crane.animation.ts';

/** As TURNING_CRANE in src/models/parts/crane-measures.ts: the height of the plate at first, how far it goes down, and the hook above it. */
export const TOP = 14;
export const DOWN = 36;
export const HOOK = 6.9;
/** From the hook to the wheel in its block. */
const BLOCK = 3.3;

const OPENS = 0.5;
const OPEN = 0.25;

/** One of the claws, along the bar that it slides on. */
const claw = (way: number): Animation[string] => (pose, { amount, working, time }) => {
  const angle = Math.PI * working;
  const open = Math.min(1, time / OPEN);
  const out = way * OPENS * open * open;
  pose.rotation.z = angle;
  pose.position.x = -Math.sin(angle) * out;
  pose.position.y = Math.cos(angle) * out - DOWN * amount;
};

const animation: Animation = {
  hook(pose, { amount }) {
    pose.position.y = -DOWN * amount;
  },
  grip(pose, { amount, working }) {
    pose.position.y = -DOWN * amount;
    pose.rotation.z = Math.PI * working;
  },
  skirt: claw(-1),
  eaves: claw(1),
  ropes(pose, { amount }) {
    pose.scale.y = ARM - TOP - HOOK - BLOCK + DOWN * amount;
  },
};

export default animation;
