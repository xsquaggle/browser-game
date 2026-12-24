import type { ReadonlyState, SimState } from '../sim/index.ts';
import type { Opening, SaveStatus, SaveStore } from './save-store.ts';

const SECONDS_BETWEEN_SAVES = 5;

/** What saving needs from the running game. */
export interface SavedGame {
  state(): ReadonlyState;
  replace(state: SimState): void;
  /** A new game, from the beginning. */
  begin(): SimState;
  timeAway(seconds: number): void;
}

/**
 * Picks up the stored game when the page opens, and stores it every few seconds, when
 * the tab is hidden and when it closes.
 */
export class Autosave {
  /** Why the stored game cannot be used. Null if there is none or it is in use. */
  refusal: Extract<Opening, { kind: 'refused' }>['reason'] | null = null;
  readonly #store: SaveStore;
  readonly #game: SavedGame;
  #lastSave = performance.now();
  #hiddenSince: number | null = null;

  constructor(store: SaveStore, game: SavedGame) {
    this.#store = store;
    this.#game = game;

    const opening = store.open();
    game.replace(opening.kind === 'continue' ? opening.state : game.begin());
    if (opening.kind === 'continue') game.timeAway(opening.awaySeconds);
    if (opening.kind === 'refused') this.refusal = opening.reason;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.save();
        this.#hiddenSince = Date.now();
      } else if (this.#hiddenSince !== null) {
        // A hidden tab draws no frames, so the game stood still. That is time away too.
        const seconds = Math.floor((Date.now() - this.#hiddenSince) / 1000);
        this.#hiddenSince = null;
        if (seconds > 0) this.#game.timeAway(seconds);
      }
    });
    // Closing a tab does not always hide it first.
    window.addEventListener('pagehide', () => this.save());
  }

  get status(): SaveStatus {
    return this.#store.status;
  }

  /** Call once per frame. */
  update(): void {
    if (performance.now() - this.#lastSave >= SECONDS_BETWEEN_SAVES * 1000) this.save();
  }

  save(): boolean {
    this.#lastSave = performance.now();
    return this.#store.write(this.#game.state());
  }

  /** Gives up the stored game and begins a new one. Ask the player first. */
  startFresh(): void {
    this.#store.startFresh();
    this.refusal = null;
    this.#game.replace(this.#game.begin());
    this.save();
  }
}
