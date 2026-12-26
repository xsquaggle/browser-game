/**
 * The front of the case swings open like the door of a cupboard. The shears come off their pegs, run
 * along the rail to where the strip comes onto the stage, turn to face along it, open, wait for a
 * breath, and cut it through from both edges at once. Then the empty case goes up, out of the way.
 */
import type { Animation } from '../animation.ts';

/** `amount` runs from 0 to 1 in this many seconds. */
export const CUT_SECONDS = 9;
/** Seconds after the start at which the blades meet and the strip is in two. */
export const CUTS = 7;

/** As SHEARS in src/models/parts/shears-measures.ts. */
export const FROM = -10;
export const TO = -0.9;
export const PIVOT = 7.75;
export const RAIL = 13;
export const RISE = 1.3;

/** Height of the pivot over the strip, with the blades open and closed. */
const OPEN_AT = 2.75;
const CLOSED_AT = 3.95;
/** And at the end, right under the rail, so that the cut is seen and the land gets through with its trees. */
const AWAY = 9.4;
/** Each blade leans out by this much, so that both edges of the strip lie between them. */
const WIDE = 0.92;
/** Not quite a right angle, so that the player in front of the stage still sees two blades. */
const TURN = -1.15;
/** From the pivot up to the swivel on the end of the chain, and how far that stands behind the blades. */
const SWIVEL = 2.95;
const BEHIND = 0.36;
/** The chain begins this far under the rail. */
const CHAIN = 0.5;

const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const part = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
const ease = (t: number): number => t * t * (3 - 2 * t);
/** Rings out like a weight on a chain: 0 at first, then 1 and back, less each time. */
const ring = (t: number, every: number, fade: number): number => (t <= 0 ? 0 : Math.sin((t / every) * Math.PI * 2) * Math.exp(-t / fade));

/** How far along the rail, from 0 to 1. */
const along = (t: number): number => ease(part(t, 1.9, 4.4));
const height = (t: number): number => {
  const lifted = PIVOT + 0.25 * ease(part(t, 1.2, 1.6));
  const down = lifted + (OPEN_AT - lifted) * ease(part(t, 3.5, 5.6));
  // The blow runs up the chain.
  return down + (CLOSED_AT - OPEN_AT) * part(t, CUTS - 0.16, CUTS) + 0.16 * ring(t - CUTS, 0.5, 0.3) + (AWAY - CLOSED_AT) * ease(part(t, 7.8, 9));
};
/** Chain and shears hang in one line, which leans back while the runner pulls away and swings when it stops. */
const lean = (t: number): number => 0.15 * ease(part(t, 1.9, 2.5)) * (1 - ease(part(t, 3.2, 4.2))) - 0.09 * ring(t - 4.1, 1.5, 0.6);
/** Forward off the pegs, until the shears are clear of them. */
const swing = (t: number): number => 0.13 * ease(part(t, 1.45, 1.9)) * (1 - ease(part(t, 3.2, 4.2)));
const turned = (t: number): number => TURN * ease(part(t, 3.9, 5.4));
/** From the runner down to the swivel. */
const chain = (t: number): number => RAIL - CHAIN - height(t) - SWIVEL;
const opened = (t: number): number => WIDE * ease(part(t, 4.6, 5.9)) * (1 - part(t, CUTS - 0.16, CUTS) ** 2) + 0.05 * ring(t - CUTS, 0.22, 0.12);

const animation: Animation = {
  case(pose, { amount }) {
    // Empty now, it makes room for the land and the train.
    pose.position.y = RISE * ease(part(amount * CUT_SECONDS, 7.6, 9));
  },
  cover(pose, { amount }) {
    const t = amount * CUT_SECONDS;
    // Out of the way to the left, over the land that will leave below it.
    pose.rotation.y = -2.75 * (1 - (1 - part(t, 0.15, 1.35)) ** 2.4) + 0.14 * ring(t - 1.1, 1.1, 0.6);
  },
  runner(pose, { amount }) {
    pose.position.x = (TO - FROM) * along(amount * CUT_SECONDS);
  },
  chain(pose, { amount }) {
    const t = amount * CUT_SECONDS;
    pose.scale.y = chain(t);
    pose.rotation.z = -lean(t);
    pose.rotation.x = -swing(t);
  },
  pin(pose, { amount }) {
    const t = amount * CUT_SECONDS;
    const [back, turn, length] = [lean(t), turned(t), chain(t)];
    // Where the end of the chain is, and from there down to the pin.
    const x = -Math.sin(back) * length;
    const z = Math.sin(swing(t)) * length;
    pose.rotation.z = -back;
    pose.rotation.y = turn;
    pose.position.x = x - Math.sin(back) * SWIVEL * Math.cos(turn) + BEHIND * Math.sin(turn);
    pose.position.y = RAIL - CHAIN - length * Math.cos(back) - SWIVEL * Math.cos(back) - PIVOT;
    pose.position.z = z + Math.sin(back) * SWIVEL * Math.sin(turn) - BEHIND * (1 - Math.cos(turn));
  },
  left(pose, { amount }) {
    pose.rotation.z = -opened(amount * CUT_SECONDS);
  },
  right(pose, { amount }) {
    pose.rotation.z = opened(amount * CUT_SECONDS);
  },
};

export default animation;
