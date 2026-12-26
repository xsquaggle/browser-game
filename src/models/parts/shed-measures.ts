/**
 * Where the building is, in metres. Everything that belongs to it is modelled around one
 * origin, the "house": the left end of the stage, on the strip's surface, in the middle of it.
 */
import { WHEEL_RADIUS } from '../measures.ts';

/** The stage run ends here, and the Great Wheel's axle lies below this point. */
export const RUN = 40;

/** Heights of the strip on each run. */
export const LEVEL = {
  stage: 0,
  ceiling: -2 * WHEEL_RADIUS.small,
  floor: -2 * WHEEL_RADIUS.small - 2 * WHEEL_RADIUS.inner,
  back: -2 * WHEEL_RADIUS.great,
} as const;

export const SHED = {
  left: -40,
  right: 80,
  /** The far wall, and the row of columns in front of it. */
  back: -28,
  columns: -18,
  /** How far the side walls come towards the audience. */
  front: 30,
  /** From one column to the next. */
  pitch: 10,
  /** The iron hall stands on the ground. The cellar lies below it. */
  ground: -3.4,
  cellar: -26,
  /** Where the ribs of the roof begin, and where they are cut off, as in a doll's house. */
  spring: 17,
  ridge: { y: 38, z: -3 },
} as const;

/** The part of the ground that is open to the cellar, once the Undercroft is. */
export const OPENING = { left: -17, right: 57, front: 8, back: -14 } as const;

/** Middle of the second strip, behind the first. */
export const MOUNTAINS_Z = -8;
/** The painted sky hangs here. */
export const CLOTH_Z = -13;

/** The nets under the return runs: their lowest point over the cellar floor, and how far that is under their ropes. */
export const NET = { floor: 0.35, sag: 1.5 } as const;

/** What the train stands on. Agreed with whoever models the train. */
export const TRACK = { z: 5.3, gauge: 1.12, top: -2.19, sleepers: -2.33, from: 13.6, to: 40.4 } as const;

/**
 * The rail of the night carriage, over the return run and nearer to the audience. The carriage hangs under it upside down, so
 * its wheels run on the underside, `over` metres above the strip, as the day train's run that far below the stage. It is as long
 * as the wheels need with the carriage in the first and in the last of its places, and leaves the flywheel at the left in view.
 */
export const NIGHT_RAIL = { z: 6.25, gauge: TRACK.gauge, over: 2.03, from: 1, to: 38.1 } as const;

/**
 * The great doors in the left wall, where everything leaves at the end: strip and train side by
 * side. The sill is at the height of the sleepers, because the page outside is.
 */
export const DOOR = { z: 1.5, width: 13, sill: -2.33, crown: 9.7 } as const;
/** Straight pieces in its round arch. The same wherever it is drawn, or the edges part. */
export const ARCH_STEPS = 48;

/** The wall in front of the Undercroft. It ends where the Great Wheel begins, which is always in the open. */
export const WALL = { left: OPENING.left, right: 28.6, face: 7.4 } as const;
