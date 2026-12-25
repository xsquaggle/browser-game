/**
 * Sizes that every model has to agree with, in metres. Built from the design's numbers.
 * A test compares them with the simulation's.
 */

/** Length of one cell of land, the smallest step the strip takes. */
export const CELL = 0.5;
/** A section of land, and the bay of shed that one machine fills. */
export const BAY = 4;
/** Across the strip. It lies between z = -3 and z = 3. */
export const STRIP_WIDTH = 6;
/** Across the mountain strip, which runs behind it. */
export const MOUNTAIN_WIDTH = 4;
/** The strip's own thickness, below y = 0. */
export const STRIP_THICKNESS = 0.16;
/** How far the highest hill rises above the bare strip. */
export const HILL = 1.1;
/** The tallest a thing on the land may be. Copies vary by a tenth either way. */
export const SCENERY_HEIGHT = 2.1;
/** Nothing on the land reaches above this, so a machine that leaves it open is never in the way. */
export const LAND_TOP = 3.45;

/**
 * The space a machine at rest must stay inside. x along the strip, y away from it, z across.
 * Below the strip there is room for a counterpart of the tool.
 */
export const MACHINE_SPACE = { x: BAY / 2, bottom: -2.3, top: 4.6, z: 4.4 } as const;
/** The space for whatever is bolted onto one. The line shaft runs through it, at y = -1.295 and z = 4.6, and is 0.1 thick to every side. */
export const FITTING_SPACE = {
  x: BAY / 2 + 0.12, bottom: -2.1, top: 4.4, z: 5.5,
  /**
   * What stays between the rails has more. No machine has anything at the end of its bay there, so a fitting may reach over
   * the land of the next one, against the travel. And two machines back to back leave room between their tools.
   */
  between: { ahead: 2.75, bottom: -2.5 },
} as const;
/** Machines stand on the rails beside the strip: this far out, with their feet this far down. */
export const RAIL = { z: 3.45, foot: -0.62 } as const;

/**
 * Where the renderer hangs the fittings that all machines share, each a model of its own.
 * The machine needs something there to hold them: a post, a bracket, a beam.
 */
export const FITTINGS = {
  'peg-drum': { x: 0, y: 3.55, z: 3.72 },
  /** Over the far edge of the bay, so that it lights what the machine has just made. */
  'work-lamp': { x: 1.62, y: 3.42, z: 0.9 },
} as const;

/** From a wheel's hub to the strip it carries. The number is the sections of land on half a turn. */
export const WHEEL_RADIUS = {
  small: (2 * BAY) / Math.PI,
  inner: (4 * BAY) / Math.PI,
  great: (8 * BAY) / Math.PI,
} as const;

/** What one model may cost. The reasoning is under "Budgets" in docs/technical.md. */
export const MODEL_LIMITS = {
  machine: { triangles: 9_000, drawCalls: 12 },
  scenery: { triangles: 900, drawCalls: 2 },
  /** One on every machine. All kinds together take at most 14 draw calls, see docs/technical.md. */
  fitting: { triangles: 600, drawCalls: 6 },
  /** All fixtures share 400,000 triangles. A bigger one than this needs agreeing first. */
  fixture: { triangles: 20_000, drawCalls: 16 },
  /** The far shape of a scenery model. */
  far: { triangles: 100 },
} as const;
