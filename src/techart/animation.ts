import type { Euler, Vector3 } from 'three';
import type { Mood } from './moods.ts';

/**
 * What an animation may depend on. Nothing else, so that a pose can be reproduced.
 *
 * Machines work on a beat: the strip moves on by one cell, and every machine's tool touches
 * the cell that has come under it. That moment is called contact. `beat` counts up to the
 * next one and the `since` values count away from the last strike.
 */
export interface AnimationInput {
  /** Game time in seconds. Stops when the game is paused. */
  time: number;
  /** Cells its strip has moved. Turn wheels and rollers with rolled(), and they never slip. */
  travel: number;
  /** Cells per second that the strip really moves. 0 when it stands still. */
  speed: number;
  /** A constant for this copy, 0 to 1. Offset by it so that copies do not move in step. */
  phase: number;

  /** Machines: 0 just after contact, rising to 1 at the next contact. */
  beat: number;
  /** Machines: 1 if the coming contact will be a strike, 0 if the machine will let it pass. */
  striking: number;
  /** Machines: seconds since its last strike. Large if it never has. */
  sinceStrike: number;
  /** Machines: the same in cells. Use it for a return stroke, so that a fast strip cannot outrun it. */
  cellsSinceStrike: number;
  /** Machines: how often it has struck since it came into view. For tools that turn on by one place each time. */
  strikes: number;
  /** Machines: 0 after a strike, rising to 1 when ready to strike again. */
  charge: number;
  /** Machines: 1 while at work, easing to 0 when switched off by a peg or when the strip stands. */
  working: number;

  /**
   * Machines that set something down: `across` is its z over the strip, and `rise` how high the land lies
   * where the tool meets it, so that the tool can stop short. Both are those of the last strike. In the
   * first half of a beat that ends in the next one they move on to that. 0 for all other machines.
   */
  across: number;
  rise: number;

  /** Shaker: 1 while its beaters wear felt, or 0. In between while the mittens are pulled over them. */
  padded: number;

  /** Fittings: seconds since the machine got it. Large after loading. */
  sinceFitted: number;
  /** Feeler: how high the land under its roller reaches, with what stands there. In metres. */
  under: number;
  /** Feeler: 1 once it has found what it seeks, easing back to 0. */
  found: number;
  /** Feeler: what it looks for, as a number from 0 to 3. In between while the player changes it. */
  seeks: number;

  /** Fixtures: 0 to 1. What it means is listed per fixture in docs/technical.md. */
  amount: number;

  /** Passengers: what they feel, for how many seconds they have, and what they felt before. */
  mood: Mood;
  moodBefore: Mood;
  sinceMood: number;
  /** Passengers: at which side something concerns them, a neighbour or the crank. -1 is their left, 1 their right. */
  side: number;
  /** Passengers: how far to their right the crank is, or the lever that it has become, in radians. */
  toLever: number;
  /**
   * Sleepers: which way the cap on their head hangs, and which way its tip does, which comes after. Seen from the seat, and
   * with a length of 1. In the night carriage that is up.
   */
  hangs: Readonly<Direction>;
  trails: Readonly<Direction>;
}

export interface Direction { x: number; y: number; z: number }

/** How long a cell is, in metres. */
const CELL = 0.5;

/** The angle, in radians around Z, of a wheel this many metres in radius that the strip rolls over. */
export function rolled(travel: number, radius: number): number {
  return ((-travel * CELL) / radius) % (Math.PI * 2);
}

/** A part's movement away from its rest pose. Starts at none each time. */
export interface PartPose {
  position: Vector3;
  rotation: Euler;
  scale: Vector3;
}

/**
 * An animation is a file `src/techart/animations/<id>.animation.ts` whose default
 * export maps the part names of a model to functions that write the part's pose. Parts
 * it leaves out stay at rest. It runs for every visible copy on every frame, so it
 * must not allocate.
 */
export type Animation = Readonly<Record<string, (pose: PartPose, input: AnimationInput) => void>>;

const files = import.meta.glob<Animation>('./animations/**/*.animation.ts', {
  eager: true,
  import: 'default',
});

const animations = new Map<string, Animation>();
for (const [path, animation] of Object.entries(files)) {
  const id = path.slice(path.lastIndexOf('/') + 1, -'.animation.ts'.length);
  if (animations.has(id)) throw new Error(`Two animation files are named "${id}"`);
  animations.set(id, animation);
}

export function hasAnimation(id: string): boolean {
  return animations.has(id);
}

export function getAnimation(id: string): Animation {
  const animation = animations.get(id);
  if (!animation) {
    throw new Error(`No animation "${id}". Expected src/techart/animations/${id}.animation.ts`);
  }
  return animation;
}
