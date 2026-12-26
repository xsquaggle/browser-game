/**
 * The station, the arrival, and what one run leaves to the next. "The ending" and "The next run"
 * in docs/game-bible.md.
 */
import type { Emit } from './land.ts';
import { ARRIVAL, FARE_BONUS_PER_COUNTRY, KEEPSAKES, KEEPSAKES_OFFERED } from './numbers.ts';
import { pieceStart } from './path.ts';
import { nextRandom } from './random.ts';
import { cellsTravelled, shedOf } from './shed.ts';
import { cellCount, cellNumber, clearCell, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND } from './types.ts';
import type { Arrival, Country, DeepReadonly, ReadonlyState, SimState, Strip } from './types.ts';
import { mainStrip, speedLimits } from './works.ts';

/** Cells per tick at one section per minute. */
const PACE = CELLS_PER_SECTION / 60 / TICKS_PER_SECOND;
const BRAKE_TICKS = ARRIVAL.brakeSeconds * TICKS_PER_SECOND;
const GATHER_TICKS = ARRIVAL.gatherSeconds * TICKS_PER_SECOND;
/** Cells per tick at the end of braking. */
const CRAWL = ARRIVAL.crawlSectionsPerMinute * PACE;
const LET_GO_CELLS = ARRIVAL.letGoWithinSections * CELLS_PER_SECTION;

/**
 * Builds the next part. The first one takes the section that is about to come onto the stage, and
 * whatever stands on it goes.
 */
export function buildStationPart(state: SimState): void {
  const main = mainStrip(state);
  let first = stationSlot(main);
  if (first === null) {
    let place = pieceStart(main.path, 'stage')! - 1;
    while (cellNumber(main, place) % CELLS_PER_SECTION !== 0) place--;
    first = slotAt(main, place);
  }
  state.stationParts += 1;
  for (let slot = first; slot < first + CELLS_PER_SECTION; slot++) {
    const seed = main.land.seed[slot]!;
    clearCell(main, slot);
    main.land.seed[slot] = seed;
    main.land.station[slot] = state.stationParts;
  }
}

/** The first slot of the section that carries the station, or null. */
function stationSlot({ land }: DeepReadonly<Strip>): number | null {
  const slot = land.station.findIndex((parts) => parts !== 0);
  return slot === -1 ? null : slot;
}

/** Cells until the station stands in the middle of the window. Null before it is begun. */
export function cellsToStation(state: ReadonlyState): number | null {
  const main = mainStrip(state);
  const slot = stationSlot(main);
  if (slot === null) return null;
  // With the fourth of its eight cells just arrived there, half of the station has passed the middle.
  const middle = slot + CELLS_PER_SECTION / 2 - 1;
  const cells = cellCount(main);
  const atWindow = slotAt(main, shedOf(main).window);
  const left = ((middle - atWindow + cells) % cells) - main.phase;
  return left > 0 ? left : left + cells;
}

/** Whether the belt stands for good. From then on, only cutting and the next run are left. */
export function hasArrived(state: ReadonlyState): boolean {
  return state.arrival === 'arrived' || state.arrival === 'cut';
}

/** Whether the belt slows down by itself, so that nobody can change its speed. */
export function isBraking(state: ReadonlyState): boolean {
  return state.arrival === 'braking' || state.arrival === 'letting-go';
}

/** Whether letting go would bring the train into the station, and not call the stop off. */
export function canLetGo(state: ReadonlyState): boolean {
  return state.arrival === 'braking' && cellsToStation(state)! <= LET_GO_CELLS;
}

/** How much faster than the regulator says the belt runs at its fastest once a stop has been asked for. 1 before that. */
export function hurry(state: ReadonlyState): number {
  return state.arrival === 'running' ? 1 : Math.max(1, speedLimits(state).fastest / state.regulator);
}

/** What the belt does in one tick between Stop and the station. */
interface Move {
  arrival: 'stopping' | 'braking';
  cells: number;
}

/**
 * After Stop the belt gathers speed until it runs as fast as the gears allow. It brakes evenly, so its
 * speed then follows from the distance that is left. `ticks` counts from Stop.
 */
function nextMove(state: ReadonlyState, arrival: Move['arrival'], ticks: number, left: number): Move {
  const usual = state.regulator * PACE;
  const top = speedLimits(state).fastest * PACE;
  const slowing = (top - CRAWL) / BRAKE_TICKS;
  const braked = left > LET_GO_CELLS ? Math.sqrt(CRAWL * CRAWL + 2 * slowing * (left - LET_GO_CELLS)) : CRAWL;
  if (arrival === 'braking') return { arrival, cells: Math.min(top, braked) };

  const gathering = (top - usual) / GATHER_TICKS;
  const cells = Math.min(top, usual + gathering * ticks);
  // Between two ticks the brakes can't be missed by more than this. If they are, the station is too near, and goes round once more.
  const missed = 1.5 * (gathering + slowing);
  const brakes = left > LET_GO_CELLS && braked <= cells && braked > cells - missed;
  return brakes ? { arrival: 'braking', cells: braked } : { arrival, cells };
}

/** Seconds until `canLetGo`, at the speed that is set now. 0 from then on, and null unless a stop has been asked for. */
export function secondsToLetGo(state: ReadonlyState): number | null {
  let { arrival } = state;
  if (arrival !== 'stopping' && arrival !== 'braking') return null;
  const lap = cellCount(mainStrip(state));
  let left = cellsToStation(state)!;
  let ticks = 0;
  while (arrival === 'stopping' || left > LET_GO_CELLS) {
    ticks += 1;
    const move = nextMove(state, arrival, state.tick - state.arrivalSince + ticks, left);
    arrival = move.arrival;
    left -= move.cells;
    if (left <= 0) left += lap;
  }
  return ticks / TICKS_PER_SECOND;
}

export function setArrival(state: SimState, now: Arrival, emit: Emit): void {
  state.arrival = now;
  state.arrivalSince = state.tick;
  emit({ type: 'arrival', now });
}

/** How far the belt moves in this tick once the player has asked for a stop, and whether that takes it to the station. */
export function approach(state: SimState, emit: Emit): { cells: number; arrives: boolean } {
  const left = cellsToStation(state)!;
  let cells = CRAWL * ARRIVAL.pulledInFaster;
  if (state.arrival === 'stopping' || state.arrival === 'braking') {
    const move = nextMove(state, state.arrival, state.tick - state.arrivalSince, left);
    if (move.arrival !== state.arrival) setArrival(state, move.arrival, emit);
    if (move.arrival === 'stopping') return { cells: move.cells, arrives: false };
    cells = move.cells;
  }
  return cells < left ? { cells, arrives: false } : { cells: left, arrives: true };
}

/** What earlier runs add to every fare. */
export function countryBonus(state: ReadonlyState): number {
  return 1 + FARE_BONUS_PER_COUNTRY * state.countries.length;
}

/** Keepsakes to choose from, drawn from those not taken in earlier runs. */
export function drawKeepsakes(state: SimState): string[] {
  const left = KEEPSAKES.map(({ id }) => id).filter((id) => !state.keepsakes.includes(id));
  const drawn: string[] = [];
  while (left.length > 0 && drawn.length < KEEPSAKES_OFFERED) {
    drawn.push(...left.splice(Math.floor(nextRandom(state) * left.length), 1));
  }
  return drawn;
}

const COUNTRY_FIELDS = ['ground', 'grass', 'snow', 'tree', 'house', 'sheep'] as const;
/** One character for each way in which those fields can be there or not. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Whether each thing is there on a cell of a finished country. */
export type CountryCell = Record<(typeof COUNTRY_FIELDS)[number], boolean>;

/** The land of this run, cut in front of the station. */
export function countryOf(state: ReadonlyState): Country {
  const main = mainStrip(state);
  const from = stationSlot(main)!;
  const cells = cellCount(main);
  let land = '';
  for (let i = 0; i < cells; i++) {
    const slot = (from + i) % cells;
    land += LETTERS[COUNTRY_FIELDS.reduce((sum, field, bit) => sum + (main.land[field][slot] === 0 ? 0 : 1 << bit), 0)];
  }
  return { land, cells: cellsTravelled(main) };
}

/** The cells of a finished country, in the order in which they passed the window. The first section is the station. */
export function readCountry({ land }: Pick<Country, 'land'>): CountryCell[] {
  return Array.from(land, (letter) => {
    const code = LETTERS.indexOf(letter);
    return Object.fromEntries(COUNTRY_FIELDS.map((field, bit) => [field, (code & (1 << bit)) !== 0])) as CountryCell;
  });
}

/** For saves: whether this land could have been written by countryOf(). */
export function isCountryLand(land: unknown): land is string {
  return typeof land === 'string' && land.length > 0 && land.length % CELLS_PER_SECTION === 0 &&
    [...land].every((letter) => LETTERS.includes(letter));
}
