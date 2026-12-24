import { pathFault, pathSections } from './path.ts';
import type { StripPath } from './path.ts';
import { isPegs } from './rules.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, MAX_STRIPS, STATE_VERSION } from './types.ts';
import type { DeepReadonly, SimState } from './types.ts';

const FORMAT = 'factory-save';

export type LoadResult =
  | { ok: true; state: SimState }
  /** `damaged` cannot be read. `too-old` has no migration. `too-new` is from a later build. */
  | { ok: false; reason: 'damaged' | 'too-old' | 'too-new'; detail: string };

/** Migrations[n] turns a version n state into a version n + 1 state. */
export type Migrations = Readonly<Record<number, (old: unknown) => unknown>>;

const MIGRATIONS: Migrations = {};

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
  for (const key of ['tick', 'random', 'nextId']) {
    if (!isCount(state[key])) return `state.${key}`;
  }

  const { strips, machines } = state;
  if (!Array.isArray(strips) || strips.length > MAX_STRIPS) return 'state.strips';
  for (const [i, strip] of strips.entries()) {
    const fault = isRecord(strip) ? stripFault(strip) : 'is missing';
    if (fault) return `state.strips[${i}]: ${fault}`;
  }

  if (!Array.isArray(machines)) return 'state.machines';
  for (const [i, m] of machines.entries()) {
    const sound =
      isRecord(m) && isCount(m['id']) && isCount(m['bay']) && isCount(m['struckAt']) &&
      typeof m['kind'] === 'string' && typeof m['run'] === 'string' &&
      strips.some((strip) => strip.id === m['strip']) && isAmount(m['charge']) &&
      isPegs(m['pegs']);
    if (!sound) return `state.machines[${i}]`;
  }
  return null;
}

function stripFault(strip: Record<string, unknown>): string | null {
  const { path, land } = strip;
  if (typeof strip['id'] !== 'string') return 'id';
  if (typeof strip['joined'] !== 'boolean') return 'joined';
  if (!isCount(strip['steps']) || !isCount(strip['roll'])) return 'steps or roll';
  if (!isAmount(strip['phase']) || !isAmount(strip['moved']) || !isAmount(strip['speed'])) return 'movement';

  if (!isRecord(path) || !Array.isArray(path['pieces'])) return 'path';
  if (![path['x'], path['y'], path['z']].every(Number.isFinite)) return 'path start';
  for (const piece of path['pieces']) {
    if (!isRecord(piece) || typeof piece['id'] !== 'string' || !isCount(piece['sections'])) return 'path piece';
    const wheel = piece['kind'] === 'wheel' && Number.isFinite(piece['turn']) && piece['turn'] !== 0;
    if (piece['kind'] !== 'run' && !wheel) return 'path piece';
  }

  const sound = path as unknown as StripPath;
  const fault = pathFault(sound);
  if (fault) return fault;
  const cells = pathSections(sound) * CELLS_PER_SECTION;
  if (!isRecord(land)) return 'land';
  for (const field of LAND_FIELDS) {
    const values = land[field];
    if (!Array.isArray(values) || values.length !== cells || !values.every(isCount)) return `land.${field}`;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A whole number from zero up. JSON has no NaN or Infinity, they arrive as null. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** Any number from zero up. */
function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
