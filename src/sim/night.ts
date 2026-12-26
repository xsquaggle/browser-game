/** Where the night carriage can hang: under the return run, as wide as a few machines. "The night carriage" in docs/game-bible.md. */
import { NIGHT, tuning } from './numbers.ts';
import { MAIN } from './shed.ts';
import type { ReadonlyState } from './types.ts';

/** Bays from the one at its middle to the one at either end. */
const ASIDE = (NIGHT.bays - 1) / 2;
/** The bays that its middle can hang in. */
const MIDDLES = Array.from({ length: tuning.shed.baysPerRun - 2 * ASIDE }, (_, i) => i + ASIDE);

/** The bays of the return run that the night carriage takes up when it hangs with its middle in this one. */
export function nightBays(middle: number): number[] {
  return Array.from({ length: NIGHT.bays }, (_, i) => middle - ASIDE + i);
}

export const canHangAt = (middle: unknown): boolean => MIDDLES.includes(middle as number);

/** Whether no machine stands where the night carriage would hang. */
export function hasRoomForNight({ machines }: Pick<ReadonlyState, 'machines'>, middle: number): boolean {
  const bays = nightBays(middle);
  return !machines.some(({ strip, run, bay }) => strip === MAIN && run === 'return' && bays.includes(bay));
}

/** Where the crane hangs it: as near as there is room to its usual place, and then to the Great Wheel. Undefined if there is none. */
export function firstNightBay(state: ReadonlyState): number | undefined {
  const away = (middle: number) => Math.abs(middle - NIGHT.arrivesAtBay);
  return MIDDLES.toSorted((a, b) => away(a) - away(b) || b - a).find((middle) => hasRoomForNight(state, middle));
}
