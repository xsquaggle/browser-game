/** Sizes of the locomotive's drive, in metres. Its model and its animation have to agree on them. */
export const DRIVE = {
  /** The big wheels. They turn once in exactly 8 m, which is two sections, or once with the pinion on the Great Wheel. */
  radius: 4 / Math.PI,
  /** From the middle of a wheel to its pin. */
  throw: 0.5,
  /** Length of the rod from the pin to what slides. */
  connecting: 3.6,
} as const;

/** What the big wheels stand on. */
export const ROLLER = {
  /** Three turns for one of a big wheel. */
  radius: 4 / (3 * Math.PI),
  /** How far they sink to let the train go. */
  sinks: 0.62,
  /** The rails are missing between these two places, seen from the middle of the locomotive. */
  gap: { from: -2.8, to: 3 },
} as const;

/** The jacks under the carriages. */
export const JACK = {
  /** From the sleepers up to the sills, while they hold the train. */
  reach: 0.96,
  /** How far the head comes down to let it go. */
  sinks: 0.3,
} as const;

/** The hammer of the clack wheel: from its pin down to the roller that rides on the cams, and how far they push it. */
export const HAMMER = { tail: 0.48, roller: 0.07, lift: 0.17 } as const;

/** The chains that hold the locomotive: from the ring in the deck forward and up to a pin on its rear beam, and the ring's height. */
const [reach, rise] = [1.61, 1.11];
export const CHAIN = { reach, rise, ring: 0.13, long: Math.hypot(reach, rise) } as const;
