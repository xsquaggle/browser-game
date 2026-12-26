import type { AnimationInput } from '../techart/animation.ts';
import { CELLS_PER_SECTION } from '../sim/index.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';
import { idleInput } from './motion.ts';

/** Cells per second, 60 on the player's dial. */
const SPEED = 8;
/** A strike on every second cell, which leaves time to see the tool go back. */
const EVERY = 2;
/** Metres from the middle to where each strike in turn sets something down, like the lanes on a strip. */
const LANES = [0, -1.8, 0.9, 1.8, -0.9];
/** Of the time between two strikes, the share that a machine needs to be ready again. */
const READY = 0.8;
/** Seconds that a passenger shows each mood for. */
const MOOD_SECONDS = 4;
const moods = Object.keys(MOODS) as Mood[];

/** Seconds in which a machine comes to work and to rest, as the lamps in the works do. */
const WAKES = 0.2;
const RESTS = 0.4;
const ALL_IN = [true];

/**
 * What a machine or fixture would be doing `seconds` into a steady run. For looking at models. `pegs` are those of its
 * drum: a machine rests on every section of land that has none. After `until`, in seconds, it has been switched off.
 */
export function demoInput(seconds: number, pegs: readonly boolean[] = ALL_IN, until = Infinity): AnimationInput {
  const travel = seconds * SPEED;
  const turn = Math.floor(seconds / MOOD_SECONDS);
  const beat = travel % 1;
  const cell = Math.floor(travel);
  const pegAt = (section: number) => pegs[((section % pegs.length) + pegs.length) % pegs.length]!;
  const isStrike = (at: number) => at % EVERY === 0 && pegAt(Math.floor(at / CELLS_PER_SECTION));
  // A stroke that has begun comes to its end.
  const lastCell = Math.ceil(until * SPEED);
  const seen = Math.min(cell, lastCell);
  let last = seen;
  while (last >= 0 && !isStrike(last)) last -= 1;
  const cellsSinceStrike = last < 0 ? 1e6 : travel - last;
  const strikesUpTo = (at: number) => Array.from({ length: at }, (_, i) => isStrike(i + 1)).filter(Boolean).length;
  const round = pegs.length * CELLS_PER_SECTION;
  const strikes = Math.floor(seen / round) * strikesUpTo(round) + strikesUpTo(seen % round);
  const striking = cell < lastCell && isStrike(cell + 1);
  // In the beat that ends in a strike the tool moves on to the next spot.
  const next = striking ? Math.min(1, beat * 2) : 0;
  const section = Math.floor(travel / CELLS_PER_SECTION);
  const since = (travel - section * CELLS_PER_SECTION) / SPEED;
  const [before, now] = [pegAt(section - 1), pegAt(section)];
  const works = before === now ? Number(now) : now ? Math.min(1, since / WAKES) : Math.max(0, 1 - since / RESTS);
  const [from, to] = [LANES[strikes % LANES.length]!, LANES[(strikes + 1) % LANES.length]!];
  return {
    ...idleInput(),
    time: seconds,
    travel,
    speed: SPEED,
    beat,
    striking: striking ? 1 : 0,
    sinceStrike: cellsSinceStrike / SPEED,
    cellsSinceStrike,
    strikes,
    charge: Math.min(1, cellsSinceStrike / (EVERY * READY)),
    working: works * Math.max(0, Math.min(1, 1 - (seconds - until) / RESTS)),
    // The gallery has no hills, so nothing here rises.
    across: from + (to - from) * next * next * (3 - 2 * next),
    // Up and down again every eight seconds.
    amount: 0.5 - 0.5 * Math.cos((seconds * Math.PI) / 4),
    mood: moods[turn % moods.length]!,
    moodBefore: moods[Math.max(0, turn - 1) % moods.length]!,
    sinceMood: seconds % MOOD_SECONDS,
  };
}
