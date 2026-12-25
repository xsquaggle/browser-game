import { bayPlace, pathSections } from './path.ts';
import { isCountryLand } from './ending.ts';
import { FITTINGS, KEEPSAKES, MACHINES, STATION_PRICES, UPGRADE_NUMBERS, tuning } from './numbers.ts';
import { canHangAt, hasRoomForNight } from './night.ts';
import { isPegs, slowShafts } from './rules.ts';
import { MAIN, MOUNTAINS, emptyNets, pathsOf } from './shed.ts';
import { ARRIVALS, CELLS_PER_SECTION, FEELS, LAND_FIELDS, SHAFT_RUNS, STATE_VERSION, THINGS, UPGRADES } from './types.ts';
import type { Arrival, DeepReadonly, Feel, SimState, Strip } from './types.ts';

const FORMAT = 'factory-save';

export type LoadResult =
  | { ok: true; state: SimState }
  /** `damaged` cannot be read. `too-old` has no migration. `too-new` is from a later build. */
  | { ok: false; reason: 'damaged' | 'too-old' | 'too-new'; detail: string };

/** Migrations[n] turns a version n state into a version n + 1 state. */
export type Migrations = Readonly<Record<number, (old: unknown) => unknown>>;

const MIGRATIONS: Migrations = {
  // Machines had no fittings.
  6: (old) => {
    const state = old as { machines: object[] };
    return { ...state, machines: state.machines.map((machine) => ({ ...machine, fitting: null, feels: 'clear' })) };
  },
  // Shafts all turned at one speed, and hoists brought as much as there was.
  7: (old) => {
    const state = old as { machines: object[]; levels: object };
    const machines = state.machines.map((machine) => ({ ...machine, lift: 0 }));
    return { ...state, machines, levels: { ...state.levels, shafts: 0 }, shafts: slowShafts() };
  },
  // Boiler and shafts had a step more, and there was a flywheel.
  8: (old) => {
    const state = old as Pick<SimState, 'machines' | 'levels' | 'shafts'>;
    const machines = state.machines.map((machine) => (machine.fitting === 'flywheel' ? { ...machine, fitting: null } : machine));
    const boiler = Math.min(state.levels.boiler, 4);
    const shafts = Math.min(state.levels.shafts, 2);
    return { ...state, machines, levels: { ...state.levels, boiler, shafts }, shafts: shafts < state.levels.shafts ? slowShafts() : state.shafts };
  },
  // Oil and paste were upgrades, and a keepsake brought paste where one now brings a shaft.
  9: (old) => {
    const state = old as Pick<SimState, 'levels' | 'keepsakes' | 'offered'>;
    const { carriage, boiler, gearing, shafts } = state.levels;
    const [keepsakes, offered] = [state.keepsakes, state.offered].map((ids) => ids.map((id) => (id === 'keepsake-paste' ? 'keepsake-shaft' : id)));
    const lent = state.keepsakes.includes('keepsake-paste') ? 1 : 0;
    return { ...state, levels: { carriage, boiler, gearing, shafts: Math.min(2, shafts + lent) }, keepsakes, offered };
  },
  // Nobody travelled by night.
  10: (old) => ({ ...(old as object), night: null, nightPassed: '' }),
};

export function writeSave(state: DeepReadonly<SimState>): string {
  return JSON.stringify({ format: FORMAT, version: STATE_VERSION, state });
}

/** Never throws. Anything that is not a sound save comes back as `ok: false`. */
export function readSave(text: string, migrations: Migrations = MIGRATIONS): LoadResult {
  let save: unknown;
  try {
    save = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'damaged', detail: 'not JSON' };
  }
  if (!isRecord(save) || save['format'] !== FORMAT || !isCount(save['version'])) {
    return { ok: false, reason: 'damaged', detail: 'not a save from this game' };
  }

  let version = save['version'];
  let state = save['state'];
  if (version > STATE_VERSION) {
    return { ok: false, reason: 'too-new', detail: `version ${version}` };
  }
  while (version < STATE_VERSION) {
    const migrate = migrations[version];
    if (!migrate) return { ok: false, reason: 'too-old', detail: `version ${version}` };
    try {
      state = migrate(state);
    } catch (error) {
      return { ok: false, reason: 'damaged', detail: `migrating version ${version}: ${error}` };
    }
    version += 1;
  }

  const fault = findFault(state);
  if (fault) return { ok: false, reason: 'damaged', detail: fault };
  return { ok: true, state: state as SimState };
}

/** Names the first thing wrong with a would-be state. Keep in step with SimState. */
function findFault(state: unknown): string | null {
  if (!isRecord(state)) return 'state is missing';
  for (const key of ['tick', 'random', 'nextId', 'splicedAt', 'stationParts', 'arrivalSince']) {
    if (!isCount(state[key])) return `state.${key}`;
  }
  for (const key of ['money', 'regulator', 'cranked']) {
    if (!isAmount(state[key])) return `state.${key}`;
  }
  if (typeof state['locomotive'] !== 'boolean') return 'state.locomotive';
  if (!isTextList(state['unlocked']) || !isTextList(state['postcards'])) return 'state.unlocked or state.postcards';
  if ((state['stationParts'] as number) > STATION_PRICES.length) return 'state.stationParts';
  if (!ARRIVALS.includes(state['arrival'] as Arrival)) return 'state.arrival';
  if (!isKeepsakes(state['keepsakes']) || !isKeepsakes(state['offered'])) return 'state.keepsakes or state.offered';
  const { countries } = state;
  if (!Array.isArray(countries) || !countries.every((c) => isRecord(c) && isCountryLand(c['land']) && isCount(c['cells']))) return 'state.countries';
  if (!isList(state['recentFares'], tuning.timeAway.recentFaresWindowSeconds, isAmount)) return 'state.recentFares';
  const { levels } = state;
  if (!isRecord(levels)) return 'state.levels';
  for (const id of UPGRADES) {
    if (!isCount(levels[id]) || levels[id] >= UPGRADE_NUMBERS[id].levels.length) return `state.levels.${id}`;
  }

  const { shafts } = state;
  if (!isRecord(shafts)) return 'state.shafts';
  for (const run of SHAFT_RUNS) {
    const shaft = shafts[run];
    if (!isRecord(shaft) || typeof shaft['setFast'] !== 'boolean' || typeof shaft['fast'] !== 'boolean') return `state.shafts.${run}`;
  }

  const { strips, machines } = state;
  if (!Array.isArray(strips) || strips.length === 0) return 'state.strips';
  for (const [i, strip] of strips.entries()) {
    const fault = isRecord(strip) ? stripFault(strip) : 'is missing';
    if (fault) return `state.strips[${i}]: ${fault}`;
    if (strip.id !== [MAIN, MOUNTAINS][i]) return `state.strips[${i}]: id`;
  }

  const stationFault = findStationFault(state as unknown as SimState);
  if (stationFault) return stationFault;

  if (!Array.isArray(machines)) return 'state.machines';
  for (const [i, m] of machines.entries()) {
    const sound =
      isRecord(m) && isCount(m['id']) && isCount(m['struckAt']) && isAmount(m['charge']) && isAmount(m['lift']) &&
      MACHINES.has(m['kind'] as string) && isPegs(m['pegs']) && typeof m['given'] === 'boolean' && FEELS.includes(m['feels'] as Feel) &&
      (m['fitting'] === null || FITTINGS.get(m['fitting'] as string)?.fits.includes(m['kind'] as string)) &&
      strips.some((strip) => strip.id === m['strip'] && bayPlace(strip.path, m['run'] as string, m['bay'] as number) !== null);
    if (!sound) return `state.machines[${i}]`;
  }

  const { night } = state as unknown as SimState;
  if (typeof state['nightPassed'] !== 'string') return 'state.nightPassed';
  if (night !== null && !(strips[0].joined && canHangAt(night) && hasRoomForNight(state as unknown as SimState, night))) return 'state.night';
  return null;
}

/** The station takes one section of the main strip, and there is no arriving without all of it. */
function findStationFault({ strips, stationParts, arrival }: SimState): string | null {
  const cells = (strip: Strip) => strip.land.station.filter((parts) => parts !== 0);
  const built = cells(strips[0]!);
  const first = strips[0]!.land.station.findIndex((parts) => parts !== 0);
  const whole =
    built.length === (stationParts > 0 ? CELLS_PER_SECTION : 0) && built.every((parts) => parts === stationParts) &&
    (stationParts === 0 || (first % CELLS_PER_SECTION === 0 && strips[0]!.land.station[first + CELLS_PER_SECTION - 1] !== 0));
  if (!whole || strips.slice(1).some((strip) => cells(strip).length > 0)) return 'state.strips: station';
  return arrival !== 'running' && stationParts < STATION_PRICES.length ? 'state.arrival' : null;
}

function stripFault(strip: Record<string, unknown>): string | null {
  const { path, land } = strip;
  if (typeof strip['id'] !== 'string') return 'id';
  if (typeof strip['joined'] !== 'boolean') return 'joined';
  if (!isCount(strip['steps']) || !isCount(strip['roll'])) return 'steps or roll';
  if (!isAmount(strip['phase']) || !isAmount(strip['moved']) || !isAmount(strip['speed'])) return 'movement';

  // The shed is built round these paths, so a strip on any other would hang in the air.
  const known = pathsOf(strip['id'], strip['joined']).find((p) => JSON.stringify(p) === JSON.stringify(path));
  if (!known) return 'path';
  const cells = pathSections(known) * CELLS_PER_SECTION;
  if (!isRecord(land)) return 'land';
  for (const field of LAND_FIELDS) {
    const values = land[field];
    if (!isList(values, cells, isCount)) return `land.${field}`;
  }

  if (!isTextList(strip['seenLast']) || strip['seenLast'].length !== cells / CELLS_PER_SECTION) return 'seenLast';
  if (!isTextList(strip['passed']) || strip['passed'].length !== 2 || !isAmount(strip['fare'])) return 'passed or fare';
  const { nets } = strip;
  for (const thing of THINGS) {
    if (!isRecord(nets) || !isList(nets[thing], emptyNets()[thing].length, isCount)) return `nets.${thing}`;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isList(value: unknown, length: number, holds: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.length === length && value.every(holds);
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isKeepsakes(value: unknown): boolean {
  return isTextList(value) && new Set(value).size === value.length && value.every((id) => KEEPSAKES.some((k) => k.id === id));
}

/** A whole number from zero up. JSON has no NaN or Infinity, they arrive as null. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** Any number from zero up. */
function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
