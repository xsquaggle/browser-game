import type { Command, CommandResult, ReadonlyState, SimEvent } from '../sim/index.ts';

/** What the interface may do to the game. */
export interface InterfaceLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  /** `volume` from 0 to 1. */
  setVolume(channel: 'master' | 'music' | 'effects' | 'ambience', volume: number): void;
}

export interface GameInterface {
  /** Called once per frame with the current state and what happened since the last frame. */
  update(state: ReadonlyState, events: readonly SimEvent[]): void;
}

/** Builds the HUD and menus inside `root`, a layer over the canvas. Empty so far. */
export function mountInterface(_root: HTMLElement, _link: InterfaceLink): GameInterface {
  return { update() {} };
}
