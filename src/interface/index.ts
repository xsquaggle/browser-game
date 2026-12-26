import './paper.css';
import type { View } from '../render/index.ts';
import type { Command, CommandResult, ReadonlyState, SimEvent } from '../sim/index.ts';
import type { Autosave } from '../storage/index.ts';
import { newJourney } from '../words/index.ts';
import type { EndingStage } from './ending.ts';
import { Hud } from './hud.ts';
import { keep, recall } from './kept.ts';
import { openLetter } from './letter.ts';
import { Menu } from './menu/menu.ts';
import type { PageName } from './menu/menu.ts';
import { applySettings } from './menu/settings.ts';
import { SaveNotice } from './save-notice.ts';
import type { Spot } from './slip-place.ts';

export type { EndingStage } from './ending.ts';
export type { PageName } from './menu/menu.ts';

/** What the interface may do to the game. */
export interface InterfaceLink {
  dispatch(command: Command): CommandResult;
  /** What dispatch() would answer, without doing it. */
  check(command: Command): CommandResult;
  /**
   * `builder` holds the player's tools: choose(kind) takes a machine in hand, `status` says what is
   * pointed at and why it would not fit. `director` moves the camera. `controls.enabled` is false
   * while a menu covers the works. The rest is explained where View defines it.
   */
  view: Pick<
    View,
    | 'builder' | 'director' | 'controls' | 'machineOnScreen' | 'speakerOnScreen' | 'act'
    | 'placeOnScreen' | 'bayOnScreen' | 'crankOnScreen'
    | 'setMargins' | 'setDetail' | 'markPeg' | 'markBay' | 'showModel' | 'showWorld'
  > & {
    /** What is on in the last scene, or null outside of it. */
    readonly ending?: EndingStage | null;
    /** Whether a scene is on that wants the picture free of paper. */
    readonly bare?: boolean;
    /** Where the belt has taken the station, on the page. Null before its first part. */
    stationOnScreen(): Spot | null;
    /** Jumps to the end of the scene that is on. False while it is too early for that. */
    skipEnding?(): boolean;
  };
  playCue(name: string): void;
  /** `volume` from 0 to 1. */
  setVolume(channel: 'master' | 'music' | 'effects' | 'ambience', volume: number): void;
  /**
   * `refusal` says why a stored game cannot be used, and startFresh() begins a new one.
   * `status` says whether saving works, and turns to 'other-tab' in the last frame this
   * tab draws.
   */
  saving: Pick<Autosave, 'refusal' | 'status' | 'startFresh'>;
}

export interface GameInterface {
  /** Called once per frame with the current state, what happened since the last frame, and the time since. */
  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number): void;
  /** Turns to a page of the menu, or puts the menu away. The game opens with the title. */
  openMenu(page: PageName | null): void;
}

/** One letter on an empty page, for a browser that cannot run the game at all. */
export function showLetter(root: HTMLElement, text: string): void {
  openLetter(root, { text }, []);
}

/** Builds the HUD and menus inside `root`, a layer over the canvas. */
export function mountInterface(root: HTMLElement, link: InterfaceLink): GameInterface {
  const kept = recall();
  const save = () => keep(kept);
  applySettings({ kept, game: link });

  const hud = new Hud(root, link, kept, save, () => menu.open('title'));
  const beginAgain = () => {
    const letter = openLetter(root, newJourney, [
      [newJourney.cancel, () => letter.remove()],
      [newJourney.confirm, () => {
        letter.remove();
        // Finished countries, postcards and keepsakes stay.
        link.dispatch({ type: 'begin-again' });
        menu.close();
      }],
    ], () => letter.remove());
  };
  const menu = new Menu(root, hud, { game: link, kept, save, beginAgain });
  const saveNotice = new SaveNotice(root, link.saving);
  menu.open('title');

  return {
    update(state, events, seconds) {
      // After a pause, or in a tab that was hidden, paper moves on by one ordinary frame.
      const passed = Math.min(seconds, 0.1);
      hud.update(state, events, passed);
      menu.update(state, passed);
      saveNotice.update();
    },
    openMenu(page) {
      if (page) menu.open(page);
      else menu.close();
    },
  };
}
