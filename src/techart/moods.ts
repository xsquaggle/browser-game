/**
 * What passengers can feel. Each mood is a posture in `postures.ts`.
 *
 * The number is how many seconds it lasts. After that they go back to one of the moods that last, which
 * depend on what the window shows.
 */
export const MOODS = {
  /** The train has never moved. They sit up, and glance at the crank. */
  waiting: Infinity,
  /** Heads follow the land from left to right, and jump back. */
  looking: Infinity,
  bored: Infinity,
  asleep: Infinity,
  /** Somebody has a hand on the lever next to them. Their heads follow it. */
  watching: Infinity,
  /** The train really moves. They lean out of the open windows, with a handkerchief or with their eyes on what comes. */
  farewell: Infinity,
  ahead: Infinity,

  applause: 3.6,
  /** For something never seen before. For those whose hat comes off. */
  'hat-up': 2,
  delight: 2.6,
  puzzled: 3,
  chat: 5,
  startled: 1.7,
  /** The carriage has come down on its springs, and every hat goes up. */
  hop: 0.8,
  /** Ahem. Then they turn round to whoever sits behind them. */
  cough: 3.4,
  /** From the windows of a carriage that has just arrived. */
  wave: 4,
} as const satisfies Record<string, number>;

export type Mood = keyof typeof MOODS;
