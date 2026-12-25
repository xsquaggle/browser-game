/** The roller rides on whatever lies under it, the arm drops when that is what the player asked for. */
import type { Animation } from '../animation.ts';

/** The model is built from the same numbers. In metres: the roller's axle over bare ground, its radius, the highest it goes. */
export const FEELER = { rest: 0.2, radius: 0.17, highest: 2.3 };
/** Radians that the arm drops. */
const DROP = -0.95;

const animation: Animation = {
  roller(pose, { under }) {
    pose.position.y = Math.min(FEELER.highest - FEELER.rest, under);
  },
  arm(pose, { found }) {
    pose.rotation.z = DROP * found;
  },
  clock(pose, { seeks }) {
    pose.rotation.y = (seeks * Math.PI) / 2;
  },
};

export default animation;
