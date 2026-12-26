/**
 * Design numbers that belong to no single entry in the manifest. Owned by game design.
 * docs/game-bible.md explains the rules that use them. Units are in the names.
 */
export const tuning = {
  belt: {
    /** While the crank is turned, before the locomotive takes over. */
    crankSectionsPerMinute: 16,
    /** Share of the roll left when the bell first rings, and when it will not stop ringing. */
    rollWarningShares: [0.25, 0.08],
  },

  shed: {
    /** Bays on every run. On the stage, only the first four stand before the window. */
    baysPerRun: 10,
    stageBaysBeforeWindow: 4,
    /** The bay, counted from 1, in front of which passengers judge a section. */
    windowBay: 9,
    /** Lengths of the wheels between the runs. The Great Wheel is two small ones plus the inner one,
     *  which gives it the same centre as the inner wheel. */
    smallWheelSections: 2,
    innerWheelSections: 4,
    greatWheelSections: 8,
    /** The wheel that brings the land back up from the return run. It makes the loop 58 sections
     *  long, so eight pegs land two places further on with every lap. */
    lastWheelSections: 4,
  },

  machines: {
    /** A waiting machine saves up work for at most this many sections. */
    chargeMaxSections: 2,
    /** Each further machine of a kind costs this much more than the one before. */
    priceGrowth: 1.3,
    /** Once the drums are open, machines that stand things on the land arrive with these pegs, or with
     *  the opposite ones if fewer such machines work there. So a new purchase takes turns at once. */
    arrivalPegs: '10101010',
    /** Share of trees that a Village Press flattens where it stamps. */
    pressFlattensTrees: 0.7,
  },

  fares: {
    /** Something must cover this share of a section, two cells of eight, to be part of its scene. */
    presentShare: 0.25,
    /** A thing that has not set yet still sways, and counts this much in the fare of its scene. */
    looseShare: 0.5,
    /** Per section and passenger, for more than two things on the grass. About what one thing pays. */
    muddle: 3,
    /** Everything pays this much more on the first lap after the splice. */
    firstLapMultiplier: 2,
    /** Paid share when a scene is the same as the one just before it, and again when passengers
     *  saw it in the same place on the last lap. Bare ground is exempt from the first. */
    alreadySeenShare: 0.5,
    /** Each point of mountain scenery adds this much to the scene in front of it. */
    backdropPerPoint: 0.1,
    /** Passengers clap once, at the first movement. */
    firstMoveTip: 4,
  },

  /** The shed is shut while the player is away. Regular passengers still pay a little. */
  timeAway: {
    ignoredBelowSeconds: 60,
    paidShareOfRecentFares: 0.2,
    recentFaresWindowSeconds: 60,
    mostPaidMinutesOfFullFares: 10,
  },
} as const;
