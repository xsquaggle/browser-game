/**
 * PLACEHOLDER RULES. They exist so that the loop, saving, rendering and tooling
 * have something to run. The simulation owner replaces this file's contents and
 * keeps the exported functions.
 *
 * What happens here: two strips move. A test machine raises the ground, grasses it and
 * plants trees on the cells that pass under it, and misses some if they come too fast.
 */
import { bayPlace } from './path.ts';
import type { StripPath } from './path.ts';
import { nextRandom } from './random.ts';
import { cellCount, cellNumber, createStrip, moveStrip, pegAt, slotAt } from './strip.ts';
import { PEGS, TICKS_PER_SECOND } from './types.ts';
import type { Command, CommandResult, ReadonlyState, SimEvent, SimState, Strip } from './types.ts';

const TEST_MACHINE = 'test-machine';
const TEST_CHARGE_PER_TICK = 0.25;
const TEST_SETTING_TICKS = 200;

type Emit = (event: SimEvent) => void;

/** A run above, a wheel, an inverted run below, and a wheel back up. */
export function testPath(z: number, runSections: number): StripPath {
  return {
    x: runSections * -2,
    y: 14,
    z,
    pieces: [
      { id: 'stage', kind: 'run', sections: runSections },
      { id: 'right', kind: 'wheel', sections: 4, turn: -180 },
      { id: 'home', kind: 'run', sections: runSections },
      { id: 'left', kind: 'wheel', sections: 4, turn: -180 },
    ],
  };
}

export function createState(seed = 1): SimState {
  const state: SimState = {
    tick: 0,
    random: seed >>> 0,
    nextId: 1,
    strips: [
      createStrip({ id: 'near', path: testPath(0, 18), speed: 4, roll: 8000 }),
      createStrip({ id: 'far', path: testPath(-8, 18), speed: 1.5, roll: 8000 }),
    ],
    machines: [],
  };
  for (const strip of state.strips) {
    for (let slot = 0; slot < cellCount(strip); slot++) strip.land.seed[slot] = randomSeed(state);
  }
  return state;
}

/**
 * Whether a command would be accepted, and if not, why. applyCommand() asks this first,
 * so a preview that asks it too can never disagree with what happens.
 */
export function checkCommand(state: ReadonlyState, command: Command): CommandResult {
  switch (command.type) {
    case 'place':
      if (command.kind !== TEST_MACHINE) return refuse(`unknown machine kind "${command.kind}"`);
      return checkBay(state, command, null);
    case 'move':
      if (!findMachine(state, command.machineId)) return refuse(`no machine with id ${command.machineId}`);
      return checkBay(state, command, command.machineId);
    case 'remove':
      return findMachine(state, command.machineId) ? OK : refuse(`no machine with id ${command.machineId}`);
    case 'set-pegs':
      if (!findMachine(state, command.machineId)) return refuse(`no machine with id ${command.machineId}`);
      return isPegs(command.pegs) ? OK : refuse(`pegs must be a list of ${PEGS} times true or false`);
    case 'time-away':
      if (Number.isSafeInteger(command.seconds) && command.seconds >= 0) return OK;
      return refuse('seconds must be a whole number');
    case 'set-speed':
      if (!findStrip(state, command.strip)) return refuse(`no strip "${command.strip}"`);
      return Number.isFinite(command.speed) && command.speed >= 0 ? OK : refuse('speed must be zero or more');
    case 'splice':
    case 'cut': {
      const strip = findStrip(state, command.strip);
      const join = command.type === 'splice';
      if (!strip) return refuse(`no strip "${command.strip}"`);
      return strip.joined === join ? refuse(join ? 'already spliced' : 'already cut') : OK;
    }
    default:
      // Reached only by untyped callers such as the test interface.
      return refuse(`unknown command "${(command as { type: string }).type}"`);
  }
}

/** Applies one command. A rejected command leaves the state untouched. */
export function applyCommand(state: SimState, command: Command, emit: Emit): CommandResult {
  const result = checkCommand(state, command);
  if (!result.ok) return result;

  switch (command.type) {
    case 'place': {
      const { kind, strip, run, bay } = command;
      const id = state.nextId++;
      state.machines.push({ id, kind, strip, run, bay, pegs: new Array<boolean>(PEGS).fill(true), charge: 1, struckAt: 0 });
      emit({ type: 'machine-placed', machineId: id, kind });
      break;
    }
    case 'move': {
      const { strip, run, bay } = command;
      const machine = findMachine(state, command.machineId)!;
      Object.assign(machine, { strip, run, bay });
      emit({ type: 'machine-moved', machineId: machine.id, kind: machine.kind });
      break;
    }
    case 'remove': {
      const machine = findMachine(state, command.machineId)!;
      state.machines.splice(state.machines.indexOf(machine), 1);
      emit({ type: 'machine-removed', machineId: machine.id, kind: machine.kind });
      break;
    }
    case 'set-pegs': {
      const machine = findMachine(state, command.machineId)!;
      machine.pegs = [...command.pegs];
      emit({ type: 'pegs-set', machineId: machine.id, kind: machine.kind });
      break;
    }
    case 'time-away':
      // PLACEHOLDER: nothing happens. The game bible decides what time away does.
      break;
    case 'set-speed':
      findStrip(state, command.strip)!.speed = command.speed;
      break;
    case 'splice':
    case 'cut': {
      const strip = findStrip(state, command.strip)!;
      strip.joined = command.type === 'splice';
      emit({ type: strip.joined ? 'spliced' : 'cut', strip: strip.id });
      break;
    }
  }
  return result;
}

/** Advances the state by exactly one tick. */
export function tickState(state: SimState, emit: Emit): void {
  state.tick += 1;
  for (const machine of state.machines) machine.charge = Math.min(1, machine.charge + TEST_CHARGE_PER_TICK);

  for (const strip of state.strips) {
    const hadRoll = strip.roll > 0;
    moveStrip(strip, strip.speed / TICKS_PER_SECOND, () => {
      if (!strip.joined) strip.land.seed[slotAt(strip, 0)] = randomSeed(state);
      strike(state, strip, emit);
    });
    if (hadRoll && strip.roll === 0) emit({ type: 'roll-empty', strip: strip.id });
  }
}

function strike(state: SimState, strip: Strip, emit: Emit): void {
  for (const machine of state.machines) {
    if (machine.strip !== strip.id) continue;
    const { id: machineId, kind, run, bay } = machine;
    const place = bayPlace(strip.path, run, bay);
    if (place === null) continue;
    const outcome = !machine.pegs[pegAt(strip, place)] ? 'off' : machine.charge < 1 ? 'busy' : 'struck';
    emit({ type: 'machine-beat', outcome, machineId, kind, strip: strip.id, run, bay, place, step: strip.steps });
    if (outcome !== 'struck') continue;

    const slot = slotAt(strip, place);
    strip.land.ground[slot] = Math.round(45 + 40 * Math.sin(cellNumber(strip, place) / 7));
    strip.land.grass[slot] = 1;
    if (nextRandom(state) < 0.4) {
      strip.land.tree[slot] = 1;
      strip.land.treeSetAt[slot] = state.tick + TEST_SETTING_TICKS;
    }
    machine.charge = 0;
    machine.struckAt = state.tick;
  }
}

/** Untyped callers and saves can hand over anything. */
export function isPegs(value: unknown): value is boolean[] {
  return Array.isArray(value) && value.length === PEGS && value.every((peg) => typeof peg === 'boolean');
}

/** Whether a machine could stand there. `mover` is the machine being moved, if it is one. */
function checkBay(
  state: ReadonlyState,
  spot: { strip: string; run: string; bay: number },
  mover: number | null,
): CommandResult {
  const strip = findStrip(state, spot.strip);
  if (!strip) return refuse(`no strip "${spot.strip}"`);
  if (bayPlace(strip.path, spot.run, spot.bay) === null) return refuse(`no bay ${spot.bay} on run "${spot.run}"`);
  const taken = state.machines.some(
    (m) => m.id !== mover && m.strip === spot.strip && m.run === spot.run && m.bay === spot.bay,
  );
  return taken ? refuse('the bay is taken') : OK;
}

function findStrip<S extends SimState | ReadonlyState>(state: S, id: string): S['strips'][number] | undefined {
  return state.strips.find((strip) => strip.id === id);
}

function findMachine<S extends SimState | ReadonlyState>(state: S, id: number): S['machines'][number] | undefined {
  return state.machines.find((machine) => machine.id === id);
}

function randomSeed(state: SimState): number {
  return Math.floor(nextRandom(state) * 65536);
}

const OK: CommandResult = { ok: true };

function refuse(reason: string): CommandResult {
  return { ok: false, reason };
}
