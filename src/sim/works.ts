/** What things cost, what the player can have next, and how steam and speed limit it. */
import {
  FAST_SHAFT, FITTINGS, FREE_SHAKERS, KEEPSAKES, MACHINES, PAID_UNLOCKS, ROLL_CELLS, SLOWEST, STATION_PRICES, UPGRADE_NUMBERS, tuning,
} from './numbers.ts';
import { MAIN, lapsSince } from './shed.ts';
import { CELLS_PER_SECTION } from './types.ts';
import type { Feel, Machine, ReadonlyState, ShaftRun, Upgrade } from './types.ts';

export function owned(state: ReadonlyState, kind: string): number {
  return state.machines.filter((machine) => machine.kind === kind).length;
}

/** Price of a machine or fitting that comes after `count` others of its kind, in whole coins. */
function grown(price: number, count: number): number {
  for (let i = 0; i < count; i++) price *= tuning.machines.priceGrowth;
  return Math.round(price);
}

function priceAfter(kind: string, count: number): number {
  return kind === 'shaker' && count < FREE_SHAKERS ? 0 : grown(MACHINES.get(kind)!.price, count);
}

function bought(state: ReadonlyState, kind: string): number {
  return state.machines.filter((machine) => machine.kind === kind && !machine.given).length;
}

/** What the next machine of a kind costs. */
export function machinePrice(state: ReadonlyState, kind: string): number {
  return priceAfter(kind, bought(state, kind));
}

/** What removing a machine pays back: the price of the last one bought of its kind, and of what it carries. */
export function machineRefund(state: ReadonlyState, { kind, given, fitting }: Pick<Machine, 'kind' | 'given' | 'fitting'>): number {
  return (given ? 0 : priceAfter(kind, bought(state, kind) - 1)) + fittingRefund(state, fitting);
}

const carried = (state: ReadonlyState, id: string) => state.machines.filter((machine) => machine.fitting === id).length;

/** What the next fitting of a kind costs. */
export function fittingPrice(state: ReadonlyState, id: string): number {
  return grown(FITTINGS.get(id)!.price, carried(state, id));
}

/** What taking a fitting off pays back: the price of the last one bought of its kind. */
export function fittingRefund(state: ReadonlyState, id: string | null): number {
  return id === null ? 0 : grown(FITTINGS.get(id)!.price, carried(state, id) - 1);
}

/** What a kind of machine can carry, in the order of the manifest. `needs` if something must be unlocked first. */
export function fittingsFor(state: ReadonlyState, kind: string): { id: string; price: number; needs: string | null; feels: readonly Feel[] }[] {
  return [...FITTINGS.values()].filter(({ fits }) => fits.includes(kind)).map(({ id, needs, feels }) => ({
    id, price: fittingPrice(state, id), needs: needs && !state.unlocked.includes(needs) ? needs : null, feels,
  }));
}

/** The next step of an upgrade. Null once there is none, `needs` if something must be unlocked first. */
export function nextUpgrade(state: ReadonlyState, id: Upgrade): { price: number; level: number; needs: string | null } | null {
  const { prices, levels, needs } = UPGRADE_NUMBERS[id];
  const step = state.levels[id];
  if (step >= prices.length) return null;
  const need = needs[step]!;
  return { price: prices[step]!, level: levels[step + 1]!, needs: need && !state.unlocked.includes(need) ? need : null };
}

/** What an upgrade gives now: passengers, steam, sections per minute, fast runs, or a multiplier. */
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

type Where = Pick<Machine, 'strip' | 'run'>;

/** The shaft that drives the machines on a run. The mountains have none. */
const shaftOf = (state: ReadonlyState, { strip, run }: Where) => (strip === MAIN ? state.shafts[run as ShaftRun] : undefined);

/** Sections a minute that a kind of machine covers on a run, as its shaft turns now. */
export function machinePace(state: ReadonlyState, kind: string, where: Where): number {
  return MACHINES.get(kind)!.sectionsPerMinute * upgradeLevel(state, 'oil') * (shaftOf(state, where)?.fast ? FAST_SHAFT.pace : 1);
}

/** Steam that a kind of machine draws on a run, as its shaft is set. */
export function machineSteam(state: ReadonlyState, kind: string, where: Where): number {
  return MACHINES.get(kind)!.steam * (shaftOf(state, where)?.setFast ? FAST_SHAFT.steam : 1);
}

/** Steam that the machines draw, and what the boiler gives. */
export function steam(state: ReadonlyState): { used: number; available: number } {
  let used = 0;
  for (const machine of state.machines) used += machineSteam(state, machine.kind, machine);
  return { used, available: upgradeLevel(state, 'boiler') };
}

/** How many runs are set to fast, and how many may be. */
export function fastRuns(state: ReadonlyState): { used: number; available: number } {
  return { used: Object.values(state.shafts).filter(({ setFast }) => setFast).length, available: upgradeLevel(state, 'shafts') };
}

/** Whether there is steam for this much more. */
export function hasSteamFor(state: ReadonlyState, more: number): boolean {
  const { used, available } = steam(state);
  return more <= 0 || used + more <= available;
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
