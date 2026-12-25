/**
 * When everything happens in the splice, in seconds after the lever. The works stand still while they
 * are sewn, so all of it is a function of time alone.
 */
import { WAITS, SPLICE_SECONDS, ENDS_MEET, behind } from '../../../techart/animations/splicer.animation.ts';
import { LETS_GO } from '../../../techart/animations/draw-bar.animation.ts';
import { ease, share } from '../ending/plan.ts';

export const BEATS = {
  /** The roll begins to sink. */
  roll: 0.55,
  /** The return run comes up from the cellar floor. */
  rails: 1.5,
  /** The camera turns to the Pit. */
  pit: 1.9,
  railsUp: 2.7,
  /** The loose end comes out of the Pit, and runs along the rails to the splicer. */
  end: 2.4,
  /** The splicer rolls up with the last wheel, and has it in place before the end arrives. */
  trolley: 3.8,
  trolleyThere: 5,
  /** The end begins to go round the last wheel. */
  wheel: 5.15,
  /** It stops a little short of the beginning, for a breath. */
  short: 6.3,
  closes: 6.5,
  /** Then the two ends touch. */
  meets: 6.75,
  /** The needle comes down. */
  blow: 7.8,
  /** The last stitch is in, and the bar lets go. Now the strip holds by itself. */
  free: 8.95,
  /** All of the loop, and it runs again. The nets fall 2.4 s after the needle came down, see fixtures.ts, and this picture has to be there first. */
  loop: 10.1,
  /** The child begins. */
  applause: 10.9,
  carriage: 12.5,
  over: 15.3,
} as const;

/** Seconds by which everything is later when the Undercroft has to be opened first. */
export const OPENS_FIRST = 6.6;

/** Metres to the left of its place at which the strip lies while it is sewn, so that the needle comes down where its ends meet. */
export const ASIDE = 1;
/** Metres that the loose end has to run along its new way: the return run, and round the last wheel. */
export const WAY = 56 - ASIDE;

/** Metres of the way that are behind the end when it comes to the last wheel. */
const TO_WHEEL = 44;
/** Metres between the two ends in that breath. */
const GAP = 0.8;
/** The end's way: when, how far, and how fast in metres per second. It goes off with a jerk, and slower and slower round the wheel. */
const legs = (from: number): readonly (readonly [at: number, metres: number, speed: number])[] => [
  [BEATS.end, from, 0], [BEATS.end + 0.4, from + 3.6, 19], [BEATS.wheel, TO_WHEEL, 17], [BEATS.short, WAY - GAP, 0], [BEATS.closes, WAY - GAP, 0],
];

/** Metres that it has run, from below the Great Wheel. Negative while it is still coming out of the Pit. */
export function ranAt(t: number, from: number): number {
  // The last bit goes faster and faster, until the ends knock together.
  if (t >= BEATS.closes) return WAY - GAP * (1 - share(t, BEATS.closes, BEATS.meets) ** 2);
  const all = legs(from);
  const next = all.findIndex(([at]) => at > t);
  if (next === 0) return from;
  const [a, x, v] = all[next - 1]!, [b, y, w] = all[next]!;
  const long = b - a, u = (t - a) / long;
  return (2 * u ** 3 - 3 * u * u + 1) * x + (u ** 3 - 2 * u * u + u) * long * v + (3 * u * u - 2 * u ** 3) * y + (u ** 3 - u * u) * long * w;
}

/** The splicer's own clock, in seconds: the lever, then a wait for the strip, and then its work. */
function clockAt(t: number): number {
  const pulled = Math.min(t, 1.2);
  if (t < BEATS.trolley) return pulled;
  if (t < BEATS.trolleyThere) return 1.3 + 1.4 * share(t, BEATS.trolley, BEATS.trolleyThere);
  // Until the ends have met, and for a moment longer, so that they are seen.
  const lowers = BEATS.blow - (ENDS_MEET - 2.7);
  return t < lowers ? 2.7 : 2.7 + (t - lowers);
}

/** The `amount` of the splicer. */
export const splicerAt = (t: number): number => Math.min(1, WAITS + ((1 - WAITS) * clockAt(t)) / SPLICE_SECONDS);

/** How far to the left of its place it is, and the last wheel with it. */
export const wheelBehind = (t: number): number => behind(splicerAt(t));

export const railsAt = (t: number): number => share(t, BEATS.rails, BEATS.railsUp);

/** How deep the roll and the Pit go down. Then nothing of them is left over the floor. */
export const ROLL_SINKS = 15.6;
export const PIT_SINKS = 3;

/** Metres that the roll has sunk into the floor, with its stand. */
export const rollSunkAt = (t: number): number => ROLL_SINKS * share(t, BEATS.roll, 2.4) ** 1.7;

/** The kerb of the Pit goes down, once nothing hangs over it. Nobody looks. */
export const pitSunkAt = (t: number): number => PIT_SINKS * ease(share(t, 5.4, 6.6));

/** The `amount` of the bar at the end of the strip. */
export const barAt = (t: number): number => share(t, BEATS.free, BEATS.free + LETS_GO);

/** The power of the lamp over the seam. Laying out light takes time, so it warms up in a few steps. */
export const lampAt = (t: number): number => Math.round(share(t, 5.6, 6.3) * 12) / 12;
