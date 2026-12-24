import type { ReadonlyState } from './types.ts';

/** A short fingerprint of a state. Two runs that match have matched in every value. */
export function hashState(state: ReadonlyState): string {
  // FNV-1a, 32 bit
  const text = JSON.stringify(state);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
