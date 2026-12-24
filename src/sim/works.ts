/** What things cost, what the player can have next, and how steam and speed limit it. */
import {
  FREE_SHAKERS, KEEPSAKES, MACHINES, PAID_UNLOCKS, ROLL_CELLS, SLOWEST, STATION_PRICES, UPGRADE_NUMBERS, tuning,
} from './numbers.ts';
import { MAIN, lapsSince } from './shed.ts';
import { CELLS_PER_SECTION } from './types.ts';
import type { Machine, ReadonlyState, Upgrade } from './types.ts';

export function owned(state: ReadonlyState, kind: string): number {
  return state.machines.filter((machine) => machine.kind === kind).length;
}

/** Price of the machine of a kind that comes after `count` others, in whole coins. */
function priceAfter(kind: string, count: number): number {
  if (kind === 'shaker' && count < FREE_SHAKERS) return 0;
  let price = MACHINES.get(kind)!.price;
  for (let i = 0; i < count; i++) price *= tuning.machines.priceGrowth;
  return Math.round(price);
}

function bought(state: ReadonlyState, kind: string): number {
  return state.machines.filter((machine) => machine.kind === kind && !machine.given).length;
}

/** What the next machine of a kind costs. */
export function machinePrice(state: ReadonlyState, kind: string): number {
  return priceAfter(kind, bought(state, kind));
}

/** What removing a machine pays back: the price of the last one bought of its kind. */
export function machineRefund(state: ReadonlyState, { kind, given }: Pick<Machine, 'kind' | 'given'>): number {
  return given ? 0 : priceAfter(kind, bought(state, kind) - 1);
}

/** The next step of an upgrade. Null once there is none, `needs` if something must be unlocked first. */
export function nextUpgrade(state: ReadonlyState, id: Upgrade): { price: number; level: number; needs: string | null } | null {
  const { prices, levels, needs } = UPGRADE_NUMBERS[id];
  const step = state.levels[id];
  if (step >= prices.length) return null;
  const need = needs[step]!;
  return { price: prices[step]!, level: levels[step + 1]!, needs: need && !state.unlocked.includes(need) ? need : null };
}

/** What an upgrade gives now: passengers, steam, sections per minute, or a multiplier. */
export function upgradeLevel(state: ReadonlyState, id: Upgrade): number {
  return UPGRADE_NUMBERS[id].levels[state.levels[id]]!;
}

/** The unlock that lies under the next dust sheet, or null after the last. `needs` if something must happen first. */
export function nextUnlock(state: ReadonlyState): { id: string; price: number; needs: string | null } | null {
  const next = PAID_UNLOCKS.find(({ id }) => !state.unlocked.includes(id));
  if (!next) return null;
  return { ...next, needs: next.needs && !state.unlocked.includes(next.needs) ? next.needs : null };
}

/** Price of the next part of the station. Null before it is offered and once it is built. */
export function stationPartPrice(state: ReadonlyState): number | null {
  return isStationOffered(state) ? (STATION_PRICES[state.stationParts] ?? null) : null;
}

/** Two laps after the splice, someone asks when they will arrive. */
export function isStationOffered(state: ReadonlyState): boolean {
  const main = mainStrip(state);
  return main.joined && lapsSince(main, state.splicedAt) >= 2;
}

/** Steam that the machines draw, and what the boiler gives. */
export function steam(state: ReadonlyState): { used: number; available: number } {
  let used = 0;
  for (const { kind } of state.machines) used += MACHINES.get(kind)!.steam;
  return { used, available: upgradeLevel(state, 'boiler') };
}

/** Whether there is steam for one more machine of a kind. */
export function hasSteamFor(state: ReadonlyState, kind: string): boolean {
  const { used, available } = steam(state);
  return used + MACHINES.get(kind)!.steam <= available;
}

export function speedLimits(state: ReadonlyState): { slowest: number; fastest: number } {
  return { slowest: SLOWEST, fastest: upgradeLevel(state, 'gearing') };
}

/** Cells on a full roll, in whole sections. */
export function rollCells({ keepsakes }: Pick<ReadonlyState, 'keepsakes'>): number {
  let cells = ROLL_CELLS;
  for (const { id, rollMultiplier } of KEEPSAKES) if (keepsakes.includes(id)) cells *= rollMultiplier;
  return Math.round(cells / CELLS_PER_SECTION) * CELLS_PER_SECTION;
}

/** What is left on the roll, 1 to 0. */
export function rollShare(state: ReadonlyState): number {
  return mainStrip(state).roll / rollCells(state);
}

export function mainStrip<S extends ReadonlyState>(state: S): S['strips'][number] {
  return state.strips.find((strip) => strip.id === MAIN)!;
}
