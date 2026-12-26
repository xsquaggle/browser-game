/**
 * When the Company mentions that it has found a new part: once the player can pay for it, has a machine to put
 * it on, and has just seen what it would be good for.
 */
import { fittingsFor } from '../sim/index.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';

const PARTS = ['fittings', 'feeler', 'mallet', 'felt', 'plough'] as const;
/** `fittings` is the first part of all, whichever it is. */
export type FoundPart = (typeof PARTS)[number];

/** Which parts are worth mentioning now, in the order in which to mention them. `read` has been said already. */
export function foundParts(state: ReadonlyState, events: readonly SimEvent[], read: readonly string[]): FoundPart[] {
  return PARTS.filter((part) => !read.includes(part) && isMissed(part, state, events) && canBuy(state, part));
}

function isMissed(part: FoundPart, state: ReadonlyState, events: readonly SimEvent[]): boolean {
  if (part === 'fittings' || part === 'feeler') return true;
  if (part === 'mallet') return events.some((event) => event.type === 'thing-fell' && event.cause === 'unset');
  // The station keeps a Crimper from its work as well, but nobody can plough a station.
  if (part === 'plough') return state.arrival === 'running' && events.some((event) => event.type === 'machine-beat' && event.kind === 'crimper' && event.outcome === 'spared');
  return events.some((beat) => beat.type === 'machine-beat' && beat.kind === 'shaker' && beat.outcome === 'struck'
    && events.some((event) => event.type === 'thing-fell' && event.cause === 'shaken' && event.strip === beat.strip && event.place === beat.place));
}

/** Not if one is in use: the player has found it without being told. */
function canBuy(state: ReadonlyState, part: FoundPart): boolean {
  if (state.machines.some(({ fitting }) => fitting === part)) return false;
  return state.machines.some(({ kind }) => fittingsFor(state, kind).some(({ id, needs, price }) => (part === 'fittings' || id === part) && needs === null && price <= state.money));
}
