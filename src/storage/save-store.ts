import { readSave, writeSave } from '../sim/index.ts';
import type { ReadonlyState, SimState } from '../sim/index.ts';

/** The part of the browser's localStorage that saving needs. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** What was found in the browser when the game opened. */
export type Opening =
  | { kind: 'new' }
  | { kind: 'continue'; state: SimState; awaySeconds: number }
  /** There is a save, and this build cannot use it. Nothing is written until startFresh(). */
  | { kind: 'refused'; reason: 'damaged' | 'too-old' | 'too-new' };

/**
 * `on`: the last write worked. `unavailable`: this browser allows no storage.
 * `failing`: the last write did not work. `other-tab`: a newer tab has taken over.
 * `waiting`: a refused save is waiting for the player to decide.
 */
export type SaveStatus = 'on' | 'unavailable' | 'failing' | 'other-tab' | 'waiting';

const PREFIX = 'stationary-express:';
export const KEYS = {
  /** The latest save. */
  current: `${PREFIX}save`,
  /** The one before it, in case the latest cannot be read. */
  previous: `${PREFIX}save-before`,
  /** The last save that was refused or given up. Kept for rescue, never read. */
  aside: `${PREFIX}save-aside`,
  /** Which tab may write. The one that opened last. */
  owner: `${PREFIX}owner`,
} as const;

/** Keeps one game in the browser. A save is its time on the first line, then its text. */
export class SaveStore {
  readonly #store: KeyValueStore | null;
  readonly #now: () => number;
  readonly #tab: string;
  #status: SaveStatus;
  /** The latest save known to be sound. */
  #sound: string | null = null;

  /** `now` gives milliseconds since 1970. `tab` must differ between open tabs. */
  constructor(store: KeyValueStore | null, now: () => number, tab: string) {
    this.#store = store;
    this.#now = now;
    this.#tab = tab;
    this.#status = store ? 'on' : 'unavailable';
  }

  get status(): SaveStatus {
    // Asked on every frame, so that a tab that lost its place knows at once.
    const writing = this.#status === 'on' || this.#status === 'failing';
    if (writing && !this.#isOwner()) this.#status = 'other-tab';
    return this.#status;
  }

  /** Reads what is there and makes this tab the one that writes. */
  open(): Opening {
    if (!this.#store) return { kind: 'new' };
    let current: string | null;
    let previous: string | null;
    try {
      this.#store.setItem(KEYS.owner, this.#tab);
      current = this.#store.getItem(KEYS.current);
      previous = this.#store.getItem(KEYS.previous);
    } catch {
      this.#status = 'unavailable';
      return { kind: 'new' };
    }
    if (current === null && previous === null) return { kind: 'new' };

    const latest = this.#read(current);
    if (latest.ok) return this.#continue(current!, latest);

    // Only damage is worth a second try. An unsuitable version is the same for both.
    const fallback = latest.reason === 'damaged' ? this.#read(previous) : null;
    if (fallback?.ok) {
      this.#putAside(current);
      return this.#continue(previous!, fallback);
    }
    this.#status = 'waiting';
    return { kind: 'refused', reason: latest.reason };
  }

  /** Saves. Returns whether the state is now safely stored. */
  write(state: ReadonlyState): boolean {
    if (!this.#store || !['on', 'failing'].includes(this.status)) return false;
    const text = writeSave(state);
    const check = readSave(text);
    if (!check.ok) {
      // A fault in the game. The last sound save is worth more than this one.
      console.error(`Not saved, because it could not be read back: ${check.detail}`);
      this.#status = 'failing';
      return false;
    }
    const save = `${Math.round(this.#now())}\n${text}`;
    try {
      if (this.#sound !== null) this.#store.setItem(KEYS.previous, this.#sound);
      this.#store.setItem(KEYS.current, save);
    } catch {
      this.#status = 'failing';
      return false;
    }
    this.#sound = save;
    this.#status = 'on';
    return true;
  }

  /**
   * Gives up the stored game, after the player has said so. It is put aside and not
   * erased. Follow it with write(), or the old game is still there next time.
   */
  startFresh(): void {
    if (!this.#store || this.status === 'other-tab') return;
    try {
      this.#putAside(this.#store.getItem(KEYS.current));
    } catch {
      // Reading failed, so there is nothing to put aside.
    }
    this.#sound = null;
    this.#status = 'on';
  }

  #continue(save: string, { state, savedAt }: { state: SimState; savedAt: number }): Opening {
    this.#sound = save;
    // A clock that was set back must not take time away from the player.
    return { kind: 'continue', state, awaySeconds: Math.max(0, Math.floor((this.#now() - savedAt) / 1000)) };
  }

  #read(save: string | null) {
    const line = save?.indexOf('\n') ?? -1;
    if (!save || !/^\d+$/.test(save.slice(0, Math.max(0, line)))) return { ok: false, reason: 'damaged' } as const;
    const result = readSave(save.slice(line + 1));
    return result.ok ? { ...result, savedAt: Number(save.slice(0, line)) } : result;
  }

  #putAside(save: string | null): void {
    if (save === null) return;
    try {
      this.#store?.setItem(KEYS.aside, save);
    } catch {
      // No room. Keeping the old one is a courtesy, playing on matters more.
    }
  }

  #isOwner(): boolean {
    try {
      return this.#store?.getItem(KEYS.owner) === this.#tab;
    } catch {
      return false;
    }
  }
}
