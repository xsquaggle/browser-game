import type { Command, CommandResult, ReadonlyState, SimEvent } from '../sim/index.ts';
import type { Autosave } from '../storage/index.ts';
import { SaveNotice } from './save-notice.ts';

/** What the interface may do to the game. */
export interface InterfaceLink {
  dispatch(command: Command): CommandResult;
  playCue(name: string): void;
  /** `volume` from 0 to 1. */
  setVolume(channel: 'master' | 'music' | 'effects' | 'ambience', volume: number): void;
  /**
   * `refusal` says why a stored game cannot be used, and startFresh() begins a new one.
   * `status` says whether saving works, and turns to 'other-tab' in the last frame this
   * tab draws. Offer startFresh() for "new game" too, after asking.
   */
  saving: Pick<Autosave, 'refusal' | 'status' | 'startFresh'>;
}

export interface GameInterface {
  /** Called once per frame with the current state and what happened since the last frame. */
  update(state: ReadonlyState, events: readonly SimEvent[]): void;
}

/** Builds the HUD and menus inside `root`, a layer over the canvas. Only a notice so far. */
export function mountInterface(root: HTMLElement, link: InterfaceLink): GameInterface {
  const notice = new SaveNotice(root, link.saving);
  return {
    update() {
      notice.update();
    },
  };
}
