import type { ReadonlyState, SimEvent } from '../sim/index.ts';

export interface GameAudio {
  /** Called once per frame with the current state and what happened since the last frame. */
  update(state: ReadonlyState, events: readonly SimEvent[]): void;
}

/**
 * Silent so far. Browsers allow sound only after the player's first click or key
 * press, so create the AudioContext then and not here.
 */
export function createAudio(): GameAudio {
  return { update() {} };
}
