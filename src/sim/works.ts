/** What things cost, what the player can have next, and how steam and speed limit it. */
import {
  FAST_SHAFT_PACE, FITTINGS, FREE_SHAKERS, KEEPSAKES, MACHINES, PAID_UNLOCKS, ROLL_CELLS, SLOWEST, STATION_PRICES, STATION_WAIT, UPGRADE_NUMBERS, tuning,
} from './numbers.ts';
import type { Wait } from './numbers.ts';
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

/** Machines of a kind that come with its unlock: the first one is in the price of its sheet, and a Shaker comes with the splice. */
function included(kind: string): number {
  return kind === 'shaker' ? FREE_SHAKERS : Number(PAID_UNLOCKS.some(({ id }) => id === kind));
}

function priceAfter(kind: string, count: number): number {
  return count < included(kind) ? 0 : grown(MACHINES.get(kind)!.price, count);
}

function bought(state: ReadonlyState, kind: string): number {
  return state.machines.filter((machine) => machine.kind === kind && !machine.given).length;
}

/** What the next machine of a kind costs. Nothing for one that came with its unlock. */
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

/** What an upgrade gives now: passengers, steam, sections per minute, or fast runs. */
export function upgradeLevel(state: ReadonlyState, id: Upgrade): number {
  return UPGRADE_NUMBERS[id].levels[state.levels[id]]!;
}

export interface NextUnlock {
  id: string;
  price: number;
  /** What must be unlocked first, or null. */
  needs: string | null;
  /** Laps still to go before it is delivered. */
  laps: number;
  /** Whether it can be had for its price now. */
  delivered: boolean;
}

/** The unlock that lies under the next dust sheet, or null after the last. */
export function nextUnlock(state: ReadonlyState): NextUnlock | null {
  const next = PAID_UNLOCKS.find(({ id }) => !state.unlocked.includes(id));
  if (!next) return null;
  const { needs, laps } = stillWaiting(state, next);
  return { id: next.id, price: next.price, needs, laps, delivered: !needs && laps === 0 };
}

function stillWaiting(state: ReadonlyState, { needs, afterLaps }: Wait): { needs: string | null; laps: number } {
  const main = mainStrip(state);
  const laps = main.joined ? lapsSince(main, state.splicedAt) : 0;
  return { needs: needs && !state.unlocked.includes(needs) ? needs : null, laps: Math.max(0, afterLaps - laps) };
}

/** Price of the next part of the station. Null before it is offered and once it is built. */
export function stationPartPrice(state: ReadonlyState): number | null {
  return isStationOffered(state) ? (STATION_PRICES[state.stationParts] ?? null) : null;
}

/** Whether someone has asked by now when they will arrive. */
export function isStationOffered(state: ReadonlyState): boolean {
  const { needs, laps } = stillWaiting(state, STATION_WAIT);
  return !needs && laps === 0;
}

/** Sections a minute that a kind of machine covers on a run, as its shaft turns now. The mountains have no shafts. */
export function machinePace(state: ReadonlyState, kind: string, { strip, run }: Pick<Machine, 'strip' | 'run'>): number {
  const fast = strip === MAIN && state.shafts[run as ShaftRun].fast;
  return MACHINES.get(kind)!.sectionsPerMinute * (fast ? FAST_SHAFT_PACE : 1);
}

/** Steam that the machines draw, and what the boiler gives. */
export function steam(state: ReadonlyState): { used: number; available: number } {
  let used = 0;
  for (const { kind } of state.machines) used += MACHINES.get(kind)!.steam;
  return { used, available: upgradeLevel(state, 'boiler') };
}

/** How many runs are set to fast, and how many may be. */
export function fastRuns(state: ReadonlyState): { used: number; available: number } {
  return { used: Object.values(state.shafts).filter(({ setFast }) => setFast).length, available: upgradeLevel(state, 'shafts') };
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
