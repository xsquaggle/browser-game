/**
 * The wheel spins, the screw runs down through its nut and pushes the die onto the land. A slow
 * machine: it draws breath before it falls, lands with a thump, and winds itself up again.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** From the die at rest down to flat land. It stops short, so that houses have room to come up. */
const STROKE = 1.82;
/** The outer length of the screw goes this far, and the inner one the rest. */
const OUTER = 0.7;
/** How far the outer screw comes down in one turn. */
const LEAD = 0.56;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** 0 held up, 1 on flat land. A little below 0 just before it falls. */
const down = ({ beat, striking, sinceStrike, charge, rise }: AnimationInput): number => {
  const breath = 0.05 * Math.sin(clamp((beat - 0.1) / 0.36) * Math.PI);
  const fall = striking * (clamp((beat - 0.3) / 0.68) ** 3 - breath);
  const bounce = 0.05 * Math.max(0, 1 - sinceStrike * 8) ** 2;
  const back = 1 - bounce - smooth(Math.max((sinceStrike - 0.12) / 0.95, (charge - 0.12) / 0.6));
  return (back > 0.001 ? Math.max(fall, back) : fall) * (1 - rise / STROKE);
};

/** The wheel and the outer screw turn as one. */
const turned = (input: AnimationInput): number => ((-down(input) * OUTER) / LEAD) * Math.PI * 2;

const animation: Animation = {
  wheel(pose, input) {
    pose.rotation.y = turned(input);
  },
  screw(pose, input) {
    pose.position.y = -OUTER * down(input);
    pose.rotation.y = turned(input);
  },
  die(pose, input) {
    pose.position.y = -STROKE * down(input);
  },
};

export default animation;
