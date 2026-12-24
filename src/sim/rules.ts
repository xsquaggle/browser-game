/**
 * PLACEHOLDER RULES. They exist so that the loop, saving, rendering and tooling
 * have something to run. The simulation owner replaces this file's contents and
 * keeps the three exported functions.
 *
 * What happens here: two strips move. A test machine raises the ground, grasses it and
 * plants trees on the cells that pass under it, and misses some if they come too fast.
 */
import { bayPlace } from './path.ts';
import type { StripPath } from './path.ts';
import { nextRandom } from './random.ts';
import { cellCount, cellNumber, createStrip, moveStrip, slotAt } from './strip.ts';
import { TICKS_PER_SECOND } from './types.ts';
import type { Command, CommandResult, SimEvent, SimState, Strip } from './types.ts';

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

/** Applies one command. A rejected command must leave the state untouched. */
export function applyCommand(state: SimState, command: Command, emit: Emit): CommandResult {
  switch (command.type) {
    case 'place': {
      const { kind, run, bay } = command;
      const strip = findStrip(state, command.strip);
      if (kind !== TEST_MACHINE) return refuse(`unknown machine kind "${kind}"`);
      if (!strip) return refuse(`no strip "${command.strip}"`);
      if (bayPlace(strip.path, run, bay) === null) return refuse(`no bay ${bay} on run "${run}"`);
      if (state.machines.some((m) => m.strip === strip.id && m.run === run && m.bay === bay)) {
        return refuse('the bay is taken');
      }
      const id = state.nextId++;
      state.machines.push({ id, kind, strip: strip.id, run, bay, charge: 1, struckAt: 0 });
      emit({ type: 'machine-placed', machineId: id, kind });
      return { ok: true };
    }
    case 'remove': {
      const index = state.machines.findIndex((m) => m.id === command.machineId);
      const machine = state.machines[index];
      if (!machine) return refuse(`no machine with id ${command.machineId}`);
      state.machines.splice(index, 1);
      emit({ type: 'machine-removed', machineId: machine.id, kind: machine.kind });
      return { ok: true };
    }
    case 'set-speed': {
      const strip = findStrip(state, command.strip);
      if (!strip) return refuse(`no strip "${command.strip}"`);
      if (!Number.isFinite(command.speed) || command.speed < 0) return refuse('speed must be zero or more');
      strip.speed = command.speed;
      return { ok: true };
    }
    case 'splice':
    case 'cut': {
      const strip = findStrip(state, command.strip);
      const join = command.type === 'splice';
      if (!strip) return refuse(`no strip "${command.strip}"`);
      if (strip.joined === join) return refuse(join ? 'already spliced' : 'already cut');
      strip.joined = join;
      emit({ type: join ? 'spliced' : 'cut', strip: strip.id });
      return { ok: true };
    }
    default:
      // Reached only by untyped callers such as the test interface.
      return refuse(`unknown command "${(command as { type: string }).type}"`);
  }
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
    const outcome = machine.charge < 1 ? 'busy' : 'struck';
    emit({ type: 'machine-beat', outcome, machineId, kind, strip: strip.id, run, bay, place, step: strip.steps });
    if (outcome === 'busy') continue;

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

function findStrip(state: SimState, id: string): Strip | undefined {
  return state.strips.find((strip) => strip.id === id);
}

function randomSeed(state: SimState): number {
  return Math.floor(nextRandom(state) * 65536);
}

function refuse(reason: string): CommandResult {
  return { ok: false, reason };
}
