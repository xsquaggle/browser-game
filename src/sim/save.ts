import { STATE_VERSION } from './types.ts';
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

  const { machines, items, delivered } = state;
  if (!Array.isArray(machines)) return 'state.machines';
  for (const [i, m] of machines.entries()) {
    const sound =
      isRecord(m) && isCount(m['id']) && typeof m['kind'] === 'string' &&
      isVec3(m['position']) && isTurns(m['turns']) && isCount(m['progress']);
    if (!sound) return `state.machines[${i}]`;
  }

  if (!Array.isArray(items)) return 'state.items';
  for (const [i, item] of items.entries()) {
    const sound =
      isRecord(item) && isCount(item['id']) && typeof item['kind'] === 'string' &&
      isVec3(item['position']) && isVec3(item['previous']) &&
      isCount(item['age']) && isTurns(item['turns']);
    if (!sound) return `state.items[${i}]`;
  }

  if (!isRecord(delivered) || !Object.values(delivered).every(isCount)) return 'state.delivered';
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A whole number from zero up. JSON has no NaN or Infinity, they arrive as null. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isVec3(value: unknown): boolean {
  return isRecord(value) && ['x', 'y', 'z'].every((axis) => Number.isFinite(value[axis]));
}

function isTurns(value: unknown): boolean {
  return value === 0 || value === 1 || value === 2 || value === 3;
}
