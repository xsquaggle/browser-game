/**
 * What turns what, from the locomotive to the last machine. Everything follows from the travel of the main strip and
 * from numbers of teeth, so nothing here can slip, and a saved game opens with every tooth in its gap.
 *
 * The way of the power: the locomotive's big wheels turn the rollers. Bevel gears at the front ends of the rollers turn
 * the long shaft under the train. That turns a short cross shaft, whose small gear turns the second wheel, and whose
 * other wheel turns the governor. The second wheel turns the pinion, and the pinion the Great Wheel. The strip runs over the Great Wheel, and under each run it
 * turns a drum, whose pegs turn the line shaft of that run. The line shaft turns the feet of the machines.
 */

/** Cells that the strip moves for one dog of the Great Wheel. */
const CELLS_PER_DOG = 2;

export const TEETH = {
  /** The dogs of the Great Wheel, and of the two wheels that drive it. */
  great: 64,
  pinion: 8,
  second: 14,
  /** The fine teeth of the second wheel, and the small gear that turns it. */
  fine: 42,
  cross: 8,
  /** Every pair of bevel gears is one to one. */
  bevel: 12,
  /** The governor: the wheel on the cross shaft, after no, one, two and three steps of gearing, and the gear that it turns. */
  gearing: [8, 12, 18, 27],
  governor: 8,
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

/** How often the governor turns for one turn of the cross shaft, after this many steps of gearing. A bigger wheel turns it faster. */
export function governorRatio(gearing: number): number {
  return TEETH.gearing[Math.max(0, Math.min(TEETH.gearing.length - 1, gearing))]! / TEETH.governor;
}

/** Turns a second of the governor when the strip runs as fast as it ever can. */
export const GOVERNOR_TOP = 4.5;
/** Turns a second at which the balls are nearly half way up. */
const HALF = 1.3;

/** How high the balls fly, 0 to 1. The first turns lift them most, so that the slowest strip already shows. */
export function governorLift(turnsPerSecond: number): number {
  const turns = Math.min(GOVERNOR_TOP, Math.abs(turnsPerSecond));
  return ((turns / (turns + HALF)) * (GOVERNOR_TOP + HALF)) / GOVERNOR_TOP;
}

/** How far from its axle a flywheel's weights lie while its shaft is slow, and while it is fast. */
export const WEIGHTS = { hub: 0.27, rim: 0.78 } as const;

/** Cells in a section. Whenever one begins at the machines, every line shaft stands as it stood at first, slow or fast. */
const SECTION = 8;
/** Cells from the moment that a line shaft lets go of one ring of pegs until the other ring has it. */
const CHANGE = 2;

/**
 * Where a line shaft and its sliding gear are, `cells` after a section began. `turned` is what the shaft has turned, in
 * cells of a slow one. `ring` is 0 on the slow ring of pegs and 1 on the fast one. A shaft that has just changed is given
 * the count at which it did, which is the start of a section, and otherwise null.
 */
export function lineAt(cells: number, fast: boolean, changedAt: number | null, out: { turned: number; ring: number }): void {
  const gone = changedAt === null ? CHANGE : cells - changedAt;
  // The strip is drawn a little behind the rules, so a change can be known before its section has begun.
  const isFast = gone < 0 ? !fast : fast;
  const speed = isFast ? 2 : 1;
  if (gone < 0 || gone >= CHANGE) {
    out.turned = cells * speed;
    out.ring = isFast ? 1 : 0;
    return;
  }
  // It lets go at one speed, and is caught at the other just where the pegs of that ring have come to.
  const t = gone / CHANGE;
  const before = 3 - speed;
  const coasted = (t ** 3 - 2 * t ** 2 + t) * before + (3 - 2 * t) * t ** 2 * speed + (t ** 3 - t ** 2) * speed;
  out.turned = changedAt! * speed + coasted * CHANGE;
  const slid = t * t * (3 - 2 * t);
  out.ring = fast ? slid : 1 - slid;
}

/** The section at which a change took hold that is first seen `cells` after the first one began. */
export function sectionAt(cells: number): number {
  return Math.round(cells / SECTION) * SECTION;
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
