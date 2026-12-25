/**
 * The last scene as numbers: what happens when, and where everything is at any moment after the cut.
 * Pure functions of time, so that a game that is opened in the middle of it goes on from there, and so
 * that every moment can be looked at.
 *
 * Lengths are in metres from the left end of the stage and from the strip's surface, as in
 * src/models/parts/shed-measures.ts. The train leaves towards -x.
 */
import { DOOR, SHED, TRACK } from '../../../models/parts/shed-measures.ts';
import { clearedAt } from '../../../techart/animations/crane-carriages.animation.ts';

/** Seconds after the cut. */
export const BEATS = {
  /** The blades meet this long after the player's hand. */
  snip: 0.35,
  doors: 4,
  doorsOpen: 9.6,
  /** The page comes in through the doors, then up to the height of the stage. */
  page: 11.6,
  pageUp: 13.6,
  /** The works run backwards, and the land runs out. */
  run: 14.4,
  /** From here on the next shed stands at the far end of the page. */
  nextShed: 21.4,
  laid: 33.8,
  /** The hooks slip, and the chains that have held the locomotive all game fall to the deck. */
  chains: 35.2,
  /** It comes down off its rollers. */
  lower: 36.8,
  whistle: 38.8,
  go: 41.2,
} as const;

/** The train's journey, in metres it has rolled. Agreed with the music, which counts one beat for every 4 m. */
export const JOURNEY = {
  toDoors: 64,
  whole: 320,
  /** Metres in which it comes to a stand. */
  braking: 24,
  /** Metres per second out in the open. */
  speed: 7.2,
} as const;

const GAINING = (2 * JOURNEY.toDoors) / JOURNEY.speed;
const STEADY = (JOURNEY.whole - JOURNEY.toDoors - JOURNEY.braking) / JOURNEY.speed;
const BRAKING = (2 * JOURNEY.braking) / JOURNEY.speed;

/** Seconds after the cut at which the train stands in the next shed, for good. */
export const STANDS = BEATS.go + GAINING + STEADY + BRAKING;

/** The arrival card is laid on the picture. The train has stood long enough for the last two lines. */
export const CARD = STANDS + 9.5;

export const clamp = (value: number, from = 0, to = 1): number => Math.min(to, Math.max(from, value));
/** 0 before `from`, 1 after `to`. */
export const share = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
/** Slow at both ends. */
export const ease = (u: number): number => u * u * (3 - 2 * u);
export const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Metres that the train has rolled. */
export function rolledAt(t: number): number {
  const since = clamp(t - BEATS.go, 0, GAINING + STEADY + BRAKING);
  if (since < GAINING) return (JOURNEY.speed / GAINING / 2) * since * since;
  if (since < GAINING + STEADY) return JOURNEY.toDoors + (since - GAINING) * JOURNEY.speed;
  const left = GAINING + STEADY + BRAKING - since;
  return JOURNEY.whole - (JOURNEY.speed / BRAKING / 2) * left * left;
}

/** Metres per second. */
export function trainSpeedAt(t: number): number {
  const since = t - BEATS.go;
  if (since <= 0 || t >= STANDS) return 0;
  if (since < GAINING) return (JOURNEY.speed * since) / GAINING;
  return Math.min(JOURNEY.speed, (JOURNEY.speed * (STANDS - t)) / BRAKING);
}

/** The moment at which the train has rolled so far. */
export function whenRolled(metres: number): number {
  const m = clamp(metres, 0, JOURNEY.whole);
  if (m < JOURNEY.toDoors) return BEATS.go + Math.sqrt((2 * m * GAINING) / JOURNEY.speed);
  const braked = m - (JOURNEY.whole - JOURNEY.braking);
  if (braked <= 0) return BEATS.go + GAINING + (m - JOURNEY.toDoors) / JOURNEY.speed;
  return STANDS - Math.sqrt((2 * (JOURNEY.braking - braked) * BRAKING) / JOURNEY.speed);
}

// ---- the land

/** How far the cut ends have curled up, 1 at rest. They whip up first. Both lie flat again once the works run. */
export function curledAt(t: number): number {
  const since = t - BEATS.snip;
  if (since <= 0) return 0;
  return (1 - Math.exp(-3.6 * since) * Math.cos(9 * since)) * (1 - ease(share(t, BEATS.run, BEATS.run + 1.5)));
}

/** Seconds in which the works get going backwards, and in which the land comes to rest. */
const RUN_UP = 4;
const RUN_DOWN = 5.5;
/** The strip springs back this far when it is cut, in metres. */
const RECOIL = 0.45;

/** Metres of land that have left the stage by the left, of `whole` that will. */
export function runOutAt(t: number, whole: number): number {
  const since = t - BEATS.run;
  const lasts = BEATS.laid - BEATS.run;
  if (since <= 0) {
    const cut = t - BEATS.snip;
    return cut <= 0 ? 0 : -RECOIL * Math.exp(-3.2 * cut) * Math.sin(9 * cut);
  }
  const top = whole / (lasts - (RUN_UP + RUN_DOWN) / 2);
  if (since < RUN_UP) return (top / RUN_UP / 2) * since * since;
  if (since < lasts - RUN_DOWN) return top * (since - RUN_UP / 2);
  const left = Math.max(0, lasts - since);
  return whole - (top / RUN_DOWN / 2) * left * left;
}

/** Metres per second at which the works run, without regard to which way. */
export function runSpeedAt(t: number, whole: number): number {
  if (t < BEATS.run || t > BEATS.laid) return 0;
  return Math.max(0, (runOutAt(t + 0.05, whole) - runOutAt(t - 0.05, whole)) / 0.1);
}

// ---- the train

/** Middle of the first carriage and of the locomotive while they stand in the shed. */
export const CAR_AT = 34;
export const LOCOMOTIVE_AT = 21.8;
/** The front of the buffers of the locomotive, and its chimney, from its own middle. */
export const NOSE = -5.2;
export const CHIMNEY = { x: -3.1, y: 1.75 };
/** From one carriage to the next, in their tower and in line. */
export const STOREY = 3.6;
export const CAR_PITCH = 14;
/** How far the train is held above the rails until it comes down. */
const LIFT = 0.16;

/**
 * The tower turns into a line because the train leaves. The first carriage pulls out from under the
 * others, which hang from the crane over nothing for a moment. Then the crane brings the lowest of
 * them after the train and sets it down, and so on. In seconds after the start: when the crane
 * begins to move it along, when it is one length behind the carriage before, when it begins to go
 * down, which is not before that, and when it touches the rails.
 */
const FOLLOWS = [
  { from: 7.7, behind: 11, down: 8.8, meets: 11 },
  { from: 11.1, behind: 15.3, down: 15, meets: 17 },
] as const;

/** When a carriage touches the rails behind the one before. The first is 0. */
export const setDownAt = (car: number): number => BEATS.go + FOLLOWS[car - 1]!.meets;

/** The springs give, and give back. */
const bounce = (t: number, at: number): number => (t < at ? 0 : -0.09 * Math.exp(-4 * (t - at)) * Math.sin(13 * (t - at)));

/** Where a carriage is, from where it stands in the shed, when the train has so many. The first is 0. */
export function carAt(car: number, t: number): { x: number; y: number } {
  if (car === 0) return { x: -rolledAt(t), y: -LIFT * loweredAt(t) + bounce(t, BEATS.lower + 0.65) };
  const since = t - BEATS.go;
  const { from, behind, down, meets } = FOLLOWS[car - 1]!;
  // The one above rides along with the one below for as long as that hangs from the crane too.
  const before = car > 1 ? FOLLOWS[car - 2]! : null;
  let x = 0;
  if (before) {
    const below = carAt(car - 1, t).x;
    // Then the crane holds it back, and the train runs on until there is room.
    x = below + CAR_PITCH * ease(share(since, from, behind));
  } else x = (car * CAR_PITCH - rolledAt(t)) * ease(share(since, from, behind));
  // The crane takes up the slack before the train goes.
  let y = 0.2 * ease(share(t, BEATS.lower - 1.4, BEATS.lower - 0.2));
  if (before) y -= (STOREY + 0.2) * ease(share(since, before.down, before.meets)) - 0.2 * ease(share(since, before.meets, before.meets + 0.4));
  y -= (STOREY + LIFT + 0.2) * ease(share(since, down, meets));
  return { x, y: y + bounce(t, setDownAt(car)) };
}

/** Where the crane is that holds the topmost of the upper carriages, how many metres its chains are let down, and how many seconds ago it let go. */
export function craneAt(cars: number, t: number): { x: number; down: number; free: number } {
  const last = cars - 1;
  const { x, y } = carAt(last, Math.min(t, setDownAt(last)));
  // It lets go, and stays behind.
  const free = Math.max(0, t - setDownAt(last) - 0.1);
  return { x, down: (3 - cars) * STOREY - y - clearedAt(free) - 0.6 * ease(share(free, 0.3, 1.8)), free };
}

/** 0 while the train is held up, 1 once it stands on the rails. It drops the last bit. */
export function loweredAt(t: number): number {
  const u = share(t, BEATS.lower, BEATS.lower + 0.65);
  return u * u;
}

// ---- outside

/** Heights of the page. The land lies on a bank of folded paper, and the rails beside it. */
export const PAGE = { low: TRACK.sleepers - 0.02, bank: -0.35, half: 3.35 } as const;
/** How far the bank reaches in under the stage. The last small wheel is in its way from there on. */
export const BANK_TO = -1.75;

/**
 * Where the doors of the next shed are. The train goes in as it would have come into this one: from
 * behind, by the right wall, to its place at the stage.
 */
export const NEXT_DOOR = CAR_AT - JOURNEY.whole + (SHED.right - CAR_AT);
export const DOORWAY = { x: SHED.left, z: DOOR.z, width: DOOR.width, floor: DOOR.sill, spring: DOOR.crown - DOOR.width / 2, crown: DOOR.crown } as const;

export const doorsAt = (t: number): number => share(t, BEATS.doors, BEATS.doorsOpen);
/** How far the page has come into the hall, from the doors at 0 to the stage at 1, and the bank folded up. */
export const pageInAt = (t: number): number => ease(share(t, BEATS.page, BEATS.page + 1.9));
export const bankUpAt = (t: number): number => ease(share(t, BEATS.pageUp, BEATS.pageUp + 0.9));

/** Sleepers fall this far ahead of the locomotive, over so many metres of its way. */
const AHEAD = 6.5;
export const FALLS_FOR = 3;
/** From here on sleepers begin to fall, towards the train. The rails end where they lie. */
export function railheadAt(t: number): number {
  const first = ease(share(t, BEATS.lower - 1.6, BEATS.go - 0.6));
  return mix(TRACK.from, LOCOMOTIVE_AT + NOSE - AHEAD - FALLS_FOR, first) - rolledAt(t);
}
