/** Heights of the crane over the strip on the stage, which its animation shares. A test compares them. */
export const CRANE = {
  /** Top of the rail on the arcade, and the arm above it. */
  rail: 23.4,
  arm: 25.6,
  /** Where the sling hangs in the hook when the machine stands in its bay. */
  eye: 7.4,
  /** How much higher everything hangs before it is let down. */
  lift: 5.5,
} as const;
