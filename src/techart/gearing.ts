/**
 * What turns what, from the locomotive to the last machine. Everything follows from the travel of the main strip and
 * from numbers of teeth, so nothing here can slip, and a saved game opens with every tooth in its gap.
 *
 * The way of the power: the locomotive's big wheels turn the rollers. Bevel gears at the front ends of the rollers turn
 * the long shaft under the train. That turns a short cross shaft, whose small gear turns the second wheel. The second
 * wheel turns the pinion, and the pinion the Great Wheel. The strip runs over the Great Wheel, and under each run it
 * turns a drum, whose pegs turn the line shaft of that run. The line shaft turns the feet of the machines.
 */

/** Cells that the strip moves for one dog of the Great Wheel. */
const CELLS_PER_DOG = 2;

export const TEETH = {
  /** The dogs of the Great Wheel, and of the two wheels that drive it. */
  great: 64,
  pinion: 8,
  second: 16,
  /** The fine teeth of the second wheel, and the small gear that turns it. */
  fine: 48,
  cross: 8,
  /** Every pair of bevel gears is one to one. */
  bevel: 12,
  /** The governor: the gear that turns its wheel, and that wheel after no, one, two and three steps of gearing. */
  change: 8,
  governor: [8, 12, 18, 27],
  /** Pads of a drum under the strip. Each fits between two slats, so there is one to a cell. */
  pads: 12,
  /** Pegs on the drum's face for a slow and for a fast line shaft, and the gear that slides from one ring to the other. */
  rings: [9, 18],
  slider: 6,
} as const;

/** Turns while the strip moves one cell. Against the clock is positive, looking down the axis from its far end. */
const great = -1 / (TEETH.great * CELLS_PER_DOG);
const pinion = (-great * TEETH.great) / TEETH.pinion;
const second = (-pinion * TEETH.pinion) / TEETH.second;
const cross = (-second * TEETH.fine) / TEETH.cross;
const drum = -1 / TEETH.pads;

export const TURNS = {
  /** Around z. The locomotive's big wheels turn with the pinion, so the two can be compared. */
  great, pinion, second, cross,
  /** Around x. */
  lay: -cross,
  /** Around z. */
  rollers: -cross,
  driver: pinion,
  drum,
  /** Around x, for a line shaft on the inner ring. On the outer ring it goes twice as fast. */
  line: (drum * TEETH.rings[0]) / TEETH.slider,
} as const;

/** The angle, in radians, of something that turns this often in a cell. */
export function turned(travel: number, turns: number): number {
  return ((travel * turns) % 1) * Math.PI * 2;
}

/** How often the governor's wheel turns for one turn of the cross shaft, after this many steps of gearing. */
export function governorRatio(gearing: number): number {
  return TEETH.change / TEETH.governor[Math.max(0, Math.min(TEETH.governor.length - 1, gearing))]!;
}

/** Turns a second at which the governor's balls are as high as they go: the strip at its top speed, at every gearing. */
export const GOVERNOR_FULL = 0.4;

/** How high the balls fly, 0 to 1, at this many turns a second. They hang until there is some speed, and then rise fast. */
export function governorLift(turnsPerSecond: number): number {
  const share = Math.max(0, Math.min(1, Math.abs(turnsPerSecond) / GOVERNOR_FULL));
  return share * share * (3 - 2 * share);
}

/** Cells of the strip that one turn of a shaft takes give the length of its stripe: the stripe then runs along with the strip. */
export function stripePitch(turns: number, cell = 0.5): number {
  return cell / Math.abs(turns);
}

/**
 * Where the teeth of a wheel have to stand so that they fit between those of another. Both have a tooth at their
 * angle, `toward` is the direction from the first wheel's axle to the second's, and all are in radians.
 */
export function meshing(angle: number, teeth: number, toward: number, otherTeeth: number): number {
  return toward + Math.PI - ((angle - toward) * teeth) / otherTeeth + Math.PI / otherTeeth;
}
