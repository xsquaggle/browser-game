/**
 * Two beaters take turns, as two people beat one carpet: the first lands on the strike and the second
 * when the machine is half ready for the next, so that one of them always stands up. Each leans back further and further as it
 * gathers strength, then slaps flat on the back of the strip and bounces. The head lags behind the
 * handle on the way down and shivers afterwards, as cane does. In felt it stays where it lands for a moment.
 */
import type { Animation, AnimationInput, PartPose } from '../animation.ts';

const DEGREE = Math.PI / 180;
/** From leaning right back, which is rest, to lying flat on the strip. */
const SLAP = 76 * DEGREE;
/** The part of it that only the last of the strength wins back. */
const STRAIN = 17 * DEGREE;
const BOUNCE = 9 * DEGREE;
/** In felt it lies this much less flat, with the wool between the canes and the strip. */
const PADDING = 3.4 * DEGREE;
/** How large the head still is inside the wool, counted from the end of the handle. */
const TUCKED = 0.15;
/** Seconds that the bounce lasts, and that the beater then takes to come up. */
const BOUNCING = 0.11;
const RISING = 0.28;
/** How far the machine has charged again when the second beater lands. */
const TURN = 0.5;
/** What the renderer gives for a machine that has not struck yet. */
const NEVER = 1e6;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
/** Slow to start and fastest at the end, like anything heavy. */
const drop = (t: number): number => clamp(t) ** 2.6;

interface Beater {
  /** 0 before it falls, 1 as it lands. */
  falling: number;
  /** Seconds since it landed. */
  since: number;
  /** How much of its strength it has back. */
  strength: number;
}

const first = ({ beat, striking, sinceStrike, charge }: AnimationInput): Beater =>
  ({ falling: striking * drop((beat - 0.64) / 0.34), since: sinceStrike, strength: charge });

function second({ sinceStrike, charge }: AnimationInput): Beater {
  if (sinceStrike >= NEVER) return { falling: 0, since: NEVER, strength: 1 };
  if (charge < TURN) return { falling: drop((charge - 0.17) / (TURN - 0.18)), since: NEVER, strength: 1 };
  // Of the time since the strike, the part since its own landing.
  return { falling: 0, since: sinceStrike * (1 - TURN / charge), strength: (charge - TURN) / (1 - TURN) };
}

function swing(pose: PartPose, { falling, since, strength }: Beater, { padded }: AnimationInput): void {
  const rested = smooth((strength - 0.5) / 0.5);
  // On a fast belt it is ready again before it had the time to come up.
  const up = Math.max(smooth((since - BOUNCING) / RISING), rested);
  const bounce = since < BOUNCING ? (1 - padded) * BOUNCE * Math.sin((since / BOUNCING) * Math.PI) : 0;
  const flat = SLAP - PADDING * padded;
  const back = flat - (flat - STRAIN * (1 - rested)) * up - bounce * (1 - up);
  pose.rotation.x = back + (flat - back) * falling;
}

function whip(pose: PartPose, { falling, since }: Beater, { padded }: AnimationInput): void {
  // Bent back while it falls, straight as it lands, and then it can only spring away from the strip.
  pose.rotation.x = -1.4 * falling * (1 - falling) - (1 - padded) * 0.16 * Math.abs(Math.sin(since * 24)) * Math.exp(-since * 7);
  // A mitten has a narrower outline than the canes, so they are pressed together in it.
  pose.scale.setScalar(1 - (1 - TUCKED) * padded);
}

const animation: Animation = {
  'handle-first': (pose, input) => swing(pose, first(input), input),
  'head-first': (pose, input) => whip(pose, first(input), input),
  'handle-second': (pose, input) => swing(pose, second(input), input),
  'head-second': (pose, input) => whip(pose, second(input), input),
};

export default animation;
