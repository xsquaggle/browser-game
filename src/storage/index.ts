/** The public face of storage. Other folders import from here only. */
import { SaveStore } from './save-store.ts';

export { Autosave } from './autosave.ts';
export type { SavedGame } from './autosave.ts';
export { SaveStore } from './save-store.ts';
export type { Opening, SaveStatus } from './save-store.ts';

/** Opens this browser's storage. Where it is switched off, the game runs without saving. */
export function browserStore(): SaveStore {
  let storage: Storage | null = null;
  try {
    // Only touching it can already throw, when a browser blocks site data.
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return new SaveStore(storage, Date.now, `${Date.now()}-${Math.random()}`);
}
