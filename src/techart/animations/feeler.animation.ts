/** The roller rides on whatever lies under it. The arm drops when the coming blow may land. */
import type { Animation } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';

/**
 * The model is built from the same numbers. In metres: where the roller is along the strip, its axle
 * over bare ground, its radius, and the highest that its lower edge goes. What is taller ducks under it.
 */
export const FEELER = { x: -1.92, rest: 0.18, radius: 0.19, highest: 2 };
/** Radians that the arm drops. */
const DROP = -0.79;

const animation: Animation = {
  ...nuts,
  roller(pose, { under }) {
    pose.position.y = Math.min(FEELER.highest, under);
  },
  arm(pose, { found }) {
    // It falls freely and rebounds a little from its stop.
    pose.rotation.z = DROP * found * found * (3.4 - 2.4 * found);
  },
  clock(pose, { seeks }) {
    pose.rotation.y = (seeks * Math.PI) / 2;
  },
};

export default animation;
