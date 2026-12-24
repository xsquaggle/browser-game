/**
 * PLACEHOLDER RULES. They exist so that the loop, saving, rendering and tooling
 * have something to run. The simulation owner replaces this file's contents and
 * keeps the three exported functions.
 *
 * What happens here: a test machine makes a test item every second. The item
 * slides five units away from the machine and is counted as delivered.
 */
import { nextRandom } from './random.ts';
import type { Command, CommandResult, Machine, SimEvent, SimState, Turns, Vec3 } from './types.ts';

export const TEST_CYCLE_TICKS = 20;
const TEST_ITEM_SPEED = 0.025;
const TEST_ITEM_LIFE_TICKS = 200;
const TEST_MACHINE = 'test-machine';
const TEST_ITEM = 'test-item';

type Emit = (event: SimEvent) => void;

export function createState(seed = 1): SimState {
  return { tick: 0, random: seed >>> 0, nextId: 1, machines: [], items: [], delivered: {} };
}

/** Applies one command. A rejected command must leave the state untouched. */
export function applyCommand(state: SimState, command: Command, emit: Emit): CommandResult {
  switch (command.type) {
    case 'place': {
      const { kind, position, turns } = command;
      if (kind !== TEST_MACHINE) return { ok: false, reason: `unknown machine kind "${kind}"` };
      if (![position.x, position.y, position.z].every(Number.isFinite)) {
        return { ok: false, reason: 'position is not finite' };
      }
      if (![0, 1, 2, 3].includes(turns)) return { ok: false, reason: 'turns is not 0 to 3' };
      if (state.machines.some((m) => samePlace(m.position, position))) {
        return { ok: false, reason: 'position is occupied' };
      }
      const machine: Machine = {
        id: state.nextId++,
        kind,
        position: { ...position },
        turns,
        progress: Math.floor(nextRandom(state) * TEST_CYCLE_TICKS),
      };
      state.machines.push(machine);
      emit({ type: 'machine-placed', machineId: machine.id, kind, position: { ...position } });
      return { ok: true };
    }
    case 'remove': {
      const index = state.machines.findIndex((m) => m.id === command.machineId);
      const machine = state.machines[index];
      if (!machine) return { ok: false, reason: `no machine with id ${command.machineId}` };
      state.machines.splice(index, 1);
      emit({
        type: 'machine-removed',
        machineId: machine.id,
        kind: machine.kind,
        position: { ...machine.position },
      });
      return { ok: true };
    }
    default:
      // Reached only by untyped callers such as the test interface.
      return { ok: false, reason: `unknown command "${(command as { type: string }).type}"` };
  }
}

/** Advances the state by exactly one tick. */
export function tickState(state: SimState, emit: Emit): void {
  state.tick += 1;

  let kept = 0;
  for (const item of state.items) {
    item.age += 1;
    item.previous = { ...item.position };
    const [dx, dz] = direction(item.turns);
    item.position.x += dx * TEST_ITEM_SPEED;
    item.position.z += dz * TEST_ITEM_SPEED;
    if (item.age >= TEST_ITEM_LIFE_TICKS) {
      state.delivered[item.kind] = (state.delivered[item.kind] ?? 0) + 1;
      emit({ type: 'item-delivered', itemId: item.id, kind: item.kind, position: item.position });
    } else {
      state.items[kept++] = item;
    }
  }
  state.items.length = kept;

  for (const machine of state.machines) {
    machine.progress += 1;
    if (machine.progress < TEST_CYCLE_TICKS) continue;
    machine.progress = 0;
    const id = state.nextId++;
    state.items.push({
      id,
      kind: TEST_ITEM,
      position: { ...machine.position },
      previous: { ...machine.position },
      age: 0,
      turns: machine.turns,
    });
    emit({ type: 'item-made', itemId: id, machineId: machine.id, kind: TEST_ITEM });
  }
}

function samePlace(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

/** Turns count counter-clockwise seen from above, matching a rotation around +Y. */
function direction(turns: Turns): readonly [dx: number, dz: number] {
  return ([[1, 0], [0, -1], [-1, 0], [0, 1]] as const)[turns];
}
