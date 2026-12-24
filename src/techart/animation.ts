import type { Euler, Vector3 } from 'three';

/** What an animation may depend on. Nothing else, so that a pose can be reproduced. */
export interface AnimationInput {
  /** Game time in seconds. Stops when the game is paused. */
  time: number;
  /**
   * Cells its strip has moved. Its whole part goes up at the moment machines strike, so
   * the fraction counts up to the next strike. Turn wheels by it, and they never slip.
   */
  travel: number;
  /** Seconds since the machine last struck. Large if it never has. */
  sinceStrike: number;
  /** 0 to 1. At 1 the machine is ready to strike. */
  charge: number;
  /** A constant for this entity, 0 to 1. Offset by it so that copies do not move in step. */
  phase: number;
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

export function getAnimation(id: string): Animation {
  const animation = animations.get(id);
  if (!animation) {
    throw new Error(`No animation "${id}". Expected src/techart/animations/${id}.animation.ts`);
  }
  return animation;
}
