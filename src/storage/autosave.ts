import type { ReadonlyState, SimState } from '../sim/index.ts';
import type { Opening, SaveStatus, SaveStore } from './save-store.ts';

const SECONDS_BETWEEN_SAVES = 5;
/** After the player has done something. A closing tab may get no time to save. */
const SECONDS_AFTER_COMMAND = 1;

/** What saving needs from the running game. */
export interface SavedGame {
  state(): ReadonlyState;
  replace(state: SimState): void;
  /** A new game, from the beginning. */
  begin(): SimState;
  timeAway(seconds: number): void;
}

/**
 * Picks up the stored game when the page opens, and stores it every few seconds, soon after
 * each command, when the tab is hidden and when it closes.
 */
export class Autosave {
  /** Why the stored game cannot be used. Null if there is none or it is in use. */
  refusal: Extract<Opening, { kind: 'refused' }>['reason'] | null = null;
  readonly #store: SaveStore;
  readonly #game: SavedGame;
  /** When to save next, on the clock of performance.now(). */
  #due = performance.now() + SECONDS_BETWEEN_SAVES * 1000;
  /** When the tab was hidden. A hidden tab draws no frames, so the game stands still from then on. */
  #hiddenSince = document.visibilityState === 'hidden' ? Date.now() : null;

  constructor(store: SaveStore, game: SavedGame) {
    this.#store = store;
    this.#game = game;

    const opening = store.open();
    game.replace(opening.kind === 'continue' ? opening.state : game.begin());
    if (opening.kind === 'continue') game.timeAway(opening.awaySeconds);
    if (opening.kind === 'refused') this.refusal = opening.reason;

    const look = () => (document.visibilityState === 'hidden' ? this.#hide() : this.#show());
    document.addEventListener('visibilitychange', look);
    // Closing a tab, or leaving for another page and coming back, does not always change its visibility.
    window.addEventListener('pagehide', () => this.#hide());
    window.addEventListener('pageshow', look);
  }

  get status(): SaveStatus {
    return this.#store.status;
  }

  /** Call once per frame. */
  update(): void {
    if (performance.now() >= this.#due) this.save();
  }

  /** Call after every command that was accepted. */
  saveSoon(): void {
    this.#due = Math.min(this.#due, performance.now() + SECONDS_AFTER_COMMAND * 1000);
  }

  save(): boolean {
    this.#due = performance.now() + SECONDS_BETWEEN_SAVES * 1000;
    return this.#store.write(this.#game.state());
  }

  /** Gives up the stored game and begins a new one. Ask the player first. */
  startFresh(): void {
    this.#store.startFresh();
    this.refusal = null;
    this.#game.replace(this.#game.begin());
    this.save();
  }

  /** Saves once. A second save with a later time would swallow the time spent hidden. */
  #hide(): void {
    if (this.#hiddenSince !== null) return;
    this.save();
    this.#hiddenSince = Date.now();
  }

  #show(): void {
    if (this.#hiddenSince === null) return;
    const seconds = Math.floor((Date.now() - this.#hiddenSince) / 1000);
    this.#hiddenSince = null;
    if (seconds > 0) this.#game.timeAway(seconds);
  }
}
