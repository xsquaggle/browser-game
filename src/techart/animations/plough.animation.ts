/** The blade lies on the land while pegs are in, and bites into hills. Where they are out, it is lifted and turns up its nose. */
import type { Animation, AnimationInput } from '../animation.ts';
import { nuts } from '../fitting-moment.ts';

/** The model is built from the same numbers. In metres, from the middle of the bay on the bare strip. */
export const PLOUGH = {
  /** The shaft that lifts it, and where the arms hold the blade while it lies on the ground. */
  shaft: { x: -1, y: 1.08 },
  held: { x: -1.65, y: 0.455 },
  /** The tip, and the middle of what lies below the blade while it is down and up. */
  prow: -2.7,
  below: { down: -1.4, up: -1.9 },
  /** How far it is lifted, and how deep it bites into a hill. */
  lifts: 1.2,
  bites: 0.55,
} as const;
/** Radians that the nose goes up when the blade is off the land. */
const NOSE = 0.16;

const { shaft, held } = PLOUGH;
const long = Math.hypot(shaft.x - held.x, shaft.y - held.y);
const lowest = (shaft.y - held.y) / long;

/** How far the lower edge is off the bare strip: `found` is 1 when the blade is down, and `under` how high the ground lies there. */
export const heightOf = ({ found, under }: AnimationInput): number => Math.min(PLOUGH.lifts, Math.max(PLOUGH.lifts * (1 - found), under - PLOUGH.bites));

/** How far the shaft has turned to lift it that high. */
const turnOf = (height: number): number => Math.asin(lowest) - Math.asin(Math.max(-1, lowest - height / long));

const animation: Animation = {
  ...nuts,
  shaft(pose, input) {
    pose.rotation.z = -turnOf(heightOf(input));
  },
  blade(pose, input) {
    // The arms turn, and it stays upright.
    pose.rotation.z = turnOf(heightOf(input)) - NOSE * (1 - Math.min(1, input.found));
  },
};

export default animation;
