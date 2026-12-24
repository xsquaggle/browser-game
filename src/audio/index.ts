import type { ReadonlyState, SimEvent } from '../sim/index.ts';

/** Where the player listens from, on this frame. */
export interface Listener {
  /** How far the frame lies between the last tick (0) and the next (1). */
  alpha: number;
  /** 0 in the shed, 1 inside the carriage. */
  inside: number;
  /** Camera position in metres, and the direction to its right. */
  position: { x: number; y: number; z: number };
  right: { x: number; y: number; z: number };
}

export interface GameAudio {
  /** Called once per frame with the current state and what happened since the last frame. */
  update(state: ReadonlyState, events: readonly SimEvent[], listener: Listener): void;
  /** For sounds that the interface makes. */
  playCue(name: string): void;
  setVolume(channel: 'master' | 'music' | 'effects' | 'ambience', volume: number): void;
}

/**
 * Silent so far. Browsers allow sound only after the player's first click or key
 * press, so create the AudioContext then and not here.
 */
export function createAudio(): GameAudio {
  return { update() {}, playCue() {}, setVolume() {} };
}
