/** Sizes of the shears and their case, counted from the house. The animation repeats some of them. */
export const SHEARS = {
  /**
   * Where the case hangs, left of the roll, and the pivot of the shears in it. Low enough to stay clear of
   * the fares and the offers in the top left corner of the screen. That is too low for the land and the
   * train, which leave below it at the end, so then it goes up by `rise`.
   */
  case: { x: -10, foot: 2.6, crown: 10.7, half: 2.2, rise: 1.8 },
  pivot: 7.25,
  /** Over the middle of the strip, in the plane of the rail. */
  z: 0,
  rail: 13,
  /** Where they cut: over the first wheel, clear of the first bay. */
  cut: -0.9,
  /** From the pivot to the tip of a blade. */
  blade: 4.3,
} as const;

/** As `signs.shearsCase` in src/words, in two lines. */
export const SHEARS_SIGN = ['IN CASE', 'OF ARRIVAL'] as const;
