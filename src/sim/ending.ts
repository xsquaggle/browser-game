/**
 * The station, the arrival, and what one run leaves to the next. "The ending" and "The next run"
 * in docs/game-bible.md.
 */
import type { Emit } from './land.ts';
import { ARRIVAL, FARE_BONUS_PER_COUNTRY, KEEPSAKES, KEEPSAKES_OFFERED } from './numbers.ts';
import { pieceStart } from './path.ts';
import { nextRandom } from './random.ts';
import { cellsTravelled, shedOf } from './shed.ts';
import { cellCount, cellNumber, clearCell, placeOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND } from './types.ts';
import type { Arrival, Country, DeepReadonly, ReadonlyState, SimState, Strip } from './types.ts';
import { mainStrip } from './works.ts';

/** Cells per tick at one section per minute. */
const PACE = CELLS_PER_SECTION / 60 / TICKS_PER_SECOND;
const BRAKE_TICKS = ARRIVAL.brakeSeconds * TICKS_PER_SECOND;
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

/**
 * Where a length can be taken out of the strip without the station going with it: at the place
 * wanted, or else just before the station.
 */
export function clearOfStation(strip: DeepReadonly<Strip>, place: number, cells: number): number {
  const slot = stationSlot(strip);
  if (slot === null) return place;
  const last = placeOf(strip, slot);
  const first = last - (CELLS_PER_SECTION - 1);
  // What is taken out begins at a section edge, up to seven cells further on.
  return last >= place && first < place + cells + CELLS_PER_SECTION - 1 ? first - cells : place;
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

/** Whether the belt runs by itself, so that nobody can change its speed or its length. */
export function isBraking(state: ReadonlyState): boolean {
  return state.arrival === 'braking' || state.arrival === 'letting-go';
}

/** Whether letting go would bring the train into the station, and not call the stop off. */
export function canLetGo(state: ReadonlyState): boolean {
  return state.arrival === 'braking' && cellsToStation(state)! <= LET_GO_CELLS;
}

export function setArrival(state: SimState, now: Arrival, emit: Emit): void {
  state.arrival = now;
  state.arrivalSince = state.tick;
  emit({ type: 'arrival', now });
}

/**
 * How far the belt moves in this tick once the player has asked for a stop, and whether that takes
 * it to the station. It brakes evenly, so its speed follows from the distance that is left.
 */
export function approach(state: SimState, emit: Emit): { cells: number; arrives: boolean } {
  const full = state.regulator * PACE;
  const crawl = Math.min(full, ARRIVAL.crawlSectionsPerMinute * PACE);
  const left = cellsToStation(state)!;
  if (state.arrival === 'stopping') {
    const brakesAt = LET_GO_CELLS + ((full + crawl) / 2) * BRAKE_TICKS;
    // If the station is nearer than that already, the belt takes it round once more.
    if (left > brakesAt || left <= brakesAt - full) return { cells: full, arrives: false };
    setArrival(state, 'braking', emit);
  }
  let cells = crawl;
  if (state.arrival === 'letting-go') cells = crawl * ARRIVAL.pulledInFaster;
  else if (left > LET_GO_CELLS) {
    const slowing = (full - crawl) / BRAKE_TICKS;
    cells = Math.min(full, Math.sqrt(crawl * crawl + 2 * slowing * (left - LET_GO_CELLS)));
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
