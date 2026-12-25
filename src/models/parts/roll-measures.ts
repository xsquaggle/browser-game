/** Sizes of the roll of blank ground, shared by its model and its animation's test. */

export const ROLL = {
  /** Radius when nothing has been used, and of the core that it is wound on. */
  full: 3.6,
  core: 1,
  /** Where it rests on the strip, along the strip from its start. */
  at: -3.7,
} as const;

/** Its radius with a share of the paper left. Equal lengths of paper are equal areas of its end. */
export function rollRadius(left: number): number {
  const { full, core } = ROLL;
  return Math.sqrt(core ** 2 + Math.max(0, Math.min(1, left)) * (full ** 2 - core ** 2));
}

/** How far the bell's hammer stands off at rest, in radians. */
export const HAMMER_SET = 0.5;

/** How far the pointer pushes the rod down before it stands at the red mark. */
export const TRIP_DROP = 0.16;
