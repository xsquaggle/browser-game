/**
 * The splicer comes out of its tunnel and waits with the needle up. When its lever is pulled the empty
 * roll sinks into the floor, the splicer rolls up, comes down on the strip and sews from the audience
 * to the back, one turn of the hand wheel for each stitch.
 */
import type { Animation, AnimationInput } from '../animation.ts';

/** `amount` runs from 0, out of sight, to this, where it waits. About four seconds. */
export const WAITS = 0.3;
/** From there `amount` runs to 1 in this many seconds. */
export const SPLICE_SECONDS = 6.5;
/** Seconds after the lever at which the two ends of the strip meet. The first stitch follows 0.3 s later. */
export const ENDS_MEET = 3;

/** As in effects/splice.ts, whose stitches the needle has to hit. */
export const STITCHES = 9;
export const FIRST_STITCH = 0.3;
export const EVERY = 0.085;

/** Metres to the left, in the tunnel and where it waits. */
const HIDDEN = 17;
const APART = 7;
/** How far the roll sinks, until nothing of it is left over the floor. */
const DEPTH = 15.6;
/** As in SPLICER of src/models/parts/splicer-measures.ts. */
export const WHEEL = 1.1;
export const PIN = 0.5;
/** Half the way of the needle across the strip, and where it stands afterwards, on the audience's side of the land. */
const ACROSS = 2.7;
const PARKED = 3.9;
/** How high the needle hangs over the strip: ready while it waits, clear of all that stands on the land, and parked beside it. */
const READY = 1.7;
const CLEAR = 3.75;
const LOW = 0.5;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const ease = (t: number): number => clamp(t) ** 2 * (3 - 2 * clamp(t));
const part = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
/** Seconds since the lever was pulled. Negative while it waits. */
const since = (amount: number): number => ((amount - WAITS) / (1 - WAITS)) * SPLICE_SECONDS;

/** How far left of its place the splicer is. The last wheel of the loop, which it carries, moves with it. */
export const behind = (amount: number): number =>
  amount < WAITS ? APART + (HIDDEN - APART) * (1 - ease(amount / WAITS)) : APART * (1 - ease(part(since(amount), 1.3, 2.7)));

/** How far the roll has sunk into the floor. */
export const rollSunk = (amount: number): number => DEPTH * part(since(amount), 0.15, 1.75) ** 1.6;

/** Turns of the hand wheel: one for every stitch, with a little run-up and a longer run-down. */
function turns(t: number): number {
  const sewn = (t - ENDS_MEET - FIRST_STITCH) / EVERY;
  if (sewn < -1) return -1 - 0.5 * (1 - part(t, 2, ENDS_MEET + FIRST_STITCH - EVERY)) ** 2;
  if (sewn < STITCHES - 1) return sewn;
  return STITCHES - 1 + 3 * (1 - (1 - part(t, ENDS_MEET + FIRST_STITCH + (STITCHES - 1) * EVERY, 5.6)) ** 2);
}

/** The pin stands lowest whenever a stitch goes in. */
const pinAngle = (amount: number): number => -Math.PI / 2 - turns(since(amount)) * Math.PI * 2;

/** Height of the needle over the strip, without the strokes of the hand wheel. */
const height = (t: number): number => (t < 4 ? READY * (1 - part(t, 2.65, ENDS_MEET) ** 2) : CLEAR * ease(part(t, 4.1, 4.7)) - (CLEAR - LOW) * ease(part(t, 5.75, SPLICE_SECONDS)));

const rolls: Animation[string] = (pose, { amount }: AnimationInput) => {
  pose.rotation.z = (behind(amount) / WHEEL) % (Math.PI * 2);
};

const animation: Animation = {
  trolley(pose, { amount }) {
    pose.position.x = -behind(amount);
  },
  'axle-1': rolls,
  'axle-2': rolls,
  body(pose, { amount }) {
    const t = since(amount);
    const sewn = part(t, ENDS_MEET + FIRST_STITCH, ENDS_MEET + FIRST_STITCH + (STITCHES - 1) * EVERY);
    pose.position.z = ACROSS * (1 - 2 * sewn) + (ACROSS + PARKED) * ease(part(t, 4.5, 5.9));
    // It leans into the blow.
    pose.rotation.z = -0.012 * Math.max(0, 1 - height(t));
  },
  'hand-wheel'(pose, { amount }) {
    pose.rotation.z = pinAngle(amount) + Math.PI / 2;
  },
  rod(pose, { amount }) {
    const angle = pinAngle(amount);
    pose.position.x = Math.cos(angle) * PIN;
    pose.position.y = Math.sin(angle) * PIN;
  },
  needle(pose, { amount }) {
    pose.position.y = height(since(amount)) + (Math.sin(pinAngle(amount)) + 1) * PIN;
  },
  lever(pose, { amount }) {
    pose.rotation.z = 0.5 - 1.1 * ease(part(since(amount), 0, 0.3)) + 0.12 * Math.sin(part(since(amount), 0.3, 0.6) * Math.PI);
  },
};

export default animation;
