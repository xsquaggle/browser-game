/**
 * What every command does and what happens in a tick. docs/game-bible.md states the rules in
 * words. The land is in land.ts, the passengers in fares.ts, and prices and limits in works.ts.
 */
import {
  approach, buildStationPart, canLetGo, clearOfStation, countryOf, drawKeepsakes, hasArrived, isBraking, setArrival,
} from './ending.ts';
import { BARE, countSecond, fareForTimeAway, watch } from './fares.ts';
import { chargeMachines, landStep, randomSeed } from './land.ts';
import type { Emit } from './land.ts';
import {
  CELLS_PER_CRANK, KEEPSAKES, MACHINES, MAX_SLACK, MONEY_AT_START, MOUNTAIN_SPEED_SHARE, SLACK_AT_SPLICE, STATION_PRICES,
  tuning,
} from './numbers.ts';
import { pieceStart } from './path.ts';
import {
  MAIN, MOUNTAINS, bayFault, emptyNets, isUpright, lapsSince, loopPath, mountainPath, openPath, slackOf,
} from './shed.ts';
import { cellCount, changePath, createStrip, moveStrip } from './strip.ts';
import { CELLS_PER_SECTION, PEGS, TICKS_PER_SECOND, UPGRADES } from './types.ts';
import type {
  Command, CommandResult, ReadonlyState, Refusal, SimState, Spot, Strip, Upgrade,
} from './types.ts';
import {
  hasSteamFor, isStationOffered, machinePrice, machineRefund, mainStrip, nextUnlock, nextUpgrade, owned, rollCells,
  speedLimits, stationPartPrice,
} from './works.ts';

/** A new game: bare boards under the window, the crank, and nothing in hand. */
export function createState(seed = 1): SimState {
  return beginRun({ tick: 0, random: seed >>> 0, nextId: 1, postcards: [], countries: [], keepsakes: [] });
}

/** What outlasts a run. */
type Kept = Pick<SimState, 'tick' | 'random' | 'nextId' | 'postcards' | 'countries' | 'keepsakes'>;

function beginRun(kept: Kept): SimState {
  const state: SimState = {
    ...kept,
    strips: [{ ...createStrip({ id: MAIN, path: openPath(false), roll: rollCells(kept) }), nets: emptyNets() }],
    machines: [],
    money: MONEY_AT_START,
    unlocked: [],
    levels: { carriage: 0, boiler: 0, gearing: 0, oil: 0, paste: 0 },
    splicedAt: 0,
    stationParts: 0,
    arrival: 'running',
    arrivalSince: 0,
    offered: [],
    regulator: tuning.belt.crankSectionsPerMinute,
    locomotive: false,
    cranked: 0,
    recentFares: new Array<number>(tuning.timeAway.recentFaresWindowSeconds).fill(0),
  };
  seedNewCells(state, mainStrip(state));
  for (const { id, opens, raises, machine, bay } of KEEPSAKES) {
    if (!state.keepsakes.includes(id)) continue;
    state.unlocked.push(...opens);
    for (const upgrade of raises) state.levels[upgrade] += 1;
    if (machine) addMachine(state, machine, { strip: MAIN, run: 'stage', bay: bay - 1 });
  }
  return state;
}

function beginAnew(state: SimState, emit: Emit): void {
  const { tick, random, nextId, postcards, countries, keepsakes } = state;
  Object.assign(state, beginRun({ tick, random, nextId, postcards, countries, keepsakes }));
  emit({ type: 'run-began', run: countries.length + 1 });
}

function addMachine(state: SimState, kind: string, { strip, run, bay }: Spot): number {
  const id = state.nextId++;
  const pegs = new Array<boolean>(PEGS).fill(true);
  state.machines.push({ id, kind, strip, run, bay, pegs, charge: CELLS_PER_SECTION, struckAt: 0 });
  return id;
}

/**
 * Whether a command would be accepted, and if not, why. applyCommand() asks this first,
 * so a preview that asks it too can never disagree with what happens.
 */
export function checkCommand(state: ReadonlyState, command: Command): CommandResult {
  const reason = findRefusal(state, command);
  return reason ? { ok: false, reason } : { ok: true };
}

function findRefusal(state: ReadonlyState, command: Command): Refusal | null {
  if (hasArrived(state) && !['cut', 'next-run', 'time-away'].includes(command.type)) return 'locked';
  switch (command.type) {
    case 'place': {
      if (!MACHINES.has(command.kind)) return 'invalid';
      if (!state.unlocked.includes(command.kind)) return 'locked';
      const fault = spotRefusal(state, command.kind, command);
      if (fault) return fault;
      if (machineAt(state, command)) return 'taken';
      if (machinePrice(state, command.kind) > state.money) return 'money';
      return hasSteamFor(state, { machine: command.kind }) ? null : 'steam';
    }
    case 'move': {
      const machine = findMachine(state, command.machineId);
      if (!machine) return 'invalid';
      const other = machineAt(state, command);
      return spotRefusal(state, machine.kind, command) ?? (other ? spotRefusal(state, other.kind, machine) : null);
    }
    case 'remove':
      return findMachine(state, command.machineId) ? null : 'invalid';
    case 'set-pegs':
      if (!findMachine(state, command.machineId) || !isPegs(command.pegs)) return 'invalid';
      return state.unlocked.includes('peg-drums') ? null : 'locked';
    case 'crank':
      return state.locomotive ? 'done' : null;
    case 'set-speed': {
      const { slowest, fastest } = speedLimits(state);
      const speed = command.sectionsPerMinute;
      if (!Number.isFinite(speed)) return 'invalid';
      if (!state.locomotive || isBraking(state)) return 'locked';
      if (speed < slowest || speed > fastest) return 'out-of-range';
      // Slowing down is always allowed.
      return speed <= state.regulator || hasSteamFor(state, { speed }) ? null : 'steam';
    }
    case 'unlock': {
      if (state.unlocked.includes(command.id)) return 'done';
      const next = nextUnlock(state);
      if (next?.id !== command.id) return 'locked';
      return next.price > state.money ? 'money' : null;
    }
    case 'upgrade': {
      if (!isUpgrade(command.id)) return 'invalid';
      const next = nextUpgrade(state, command.id);
      if (!next) return 'done';
      if (next.needs) return 'locked';
      return next.price > state.money ? 'money' : null;
    }
    case 'splice': {
      const main = mainStrip(state);
      if (main.joined) return 'done';
      return main.roll <= rollCells(state) * tuning.belt.rollWarningShares[0] ? null : 'locked';
    }
    case 'set-slack': {
      const main = mainStrip(state);
      if (!Number.isInteger(command.sections)) return 'invalid';
      // The first lap has to come round before the loop can be let out or taken in.
      if (!main.joined || lapsSince(main, state.splicedAt) < 1 || isBraking(state)) return 'locked';
      return command.sections < 0 || command.sections > MAX_SLACK ? 'out-of-range' : null;
    }
    case 'build-station-part': {
      if (!isStationOffered(state)) return 'locked';
      const price = stationPartPrice(state);
      if (price === null) return 'done';
      return price > state.money ? 'money' : null;
    }
    case 'stop':
      if (state.stationParts < STATION_PRICES.length) return 'locked';
      return state.arrival === 'running' ? null : 'done';
    case 'let-go':
      if (state.arrival === 'letting-go') return 'done';
      return state.arrival === 'running' ? 'locked' : null;
    case 'cut':
      if (state.arrival === 'cut') return 'done';
      return state.arrival === 'arrived' ? null : 'locked';
    case 'next-run':
      if (state.arrival !== 'cut') return 'locked';
      if (command.keepsake === null) return state.offered.length === 0 ? null : 'invalid';
      return state.offered.includes(command.keepsake) ? null : 'invalid';
    case 'begin-again':
      return null;
    case 'time-away':
      return Number.isSafeInteger(command.seconds) && command.seconds >= 0 ? null : 'invalid';
    default:
      // Reached only by untyped callers such as the test interface.
      return 'invalid';
  }
}

/** Applies one command. A rejected command leaves the state untouched. */
export function applyCommand(state: SimState, command: Command, emit: Emit): CommandResult {
  const result = checkCommand(state, command);
  if (!result.ok) return result;

  switch (command.type) {
    case 'place': {
      const { kind } = command;
      state.money -= machinePrice(state, kind);
      emit({ type: 'machine-placed', machineId: addMachine(state, kind, command), kind });
      break;
    }
    case 'move': {
      const machine = findMachine(state, command.machineId)!;
      const other = machineAt(state, command);
      const { strip, run, bay } = machine;
      Object.assign(machine, { strip: command.strip, run: command.run, bay: command.bay });
      emit({ type: 'machine-moved', machineId: machine.id, kind: machine.kind });
      if (other && other !== machine) {
        Object.assign(other, { strip, run, bay });
        emit({ type: 'machine-moved', machineId: other.id, kind: other.kind });
      }
      break;
    }
    case 'remove': {
      const { id, kind } = findMachine(state, command.machineId)!;
      state.money += machineRefund(state, kind);
      state.machines = state.machines.filter((machine) => machine.id !== id);
      emit({ type: 'machine-removed', machineId: id, kind });
      break;
    }
    case 'set-pegs': {
      const machine = findMachine(state, command.machineId)!;
      machine.pegs = [...command.pegs];
      emit({ type: 'pegs-set', machineId: machine.id, kind: machine.kind });
      break;
    }
    case 'crank':
      state.cranked = CELLS_PER_CRANK;
      break;
    case 'set-speed':
      state.regulator = command.sectionsPerMinute;
      break;
    case 'unlock':
      state.money -= nextUnlock(state)!.price;
      unlock(state, command.id, emit);
      break;
    case 'upgrade': {
      const id = command.id as Upgrade;
      state.money -= nextUpgrade(state, id)!.price;
      state.levels[id] += 1;
      emit({ type: 'upgraded', id, level: state.levels[id] });
      break;
    }
    case 'splice':
      splice(state, emit);
      break;
    case 'set-slack': {
      const main = mainStrip(state);
      const path = loopPath(command.sections);
      const takenOut = Math.max(0, slackOf(main.path) - command.sections) * CELLS_PER_SECTION;
      if (command.sections !== slackOf(main.path)) {
        changeLength(state, main, path, clearOfStation(main, endOfReturn(main), takenOut));
      }
      emit({ type: 'slack-set', sections: command.sections });
      break;
    }
    case 'build-station-part':
      state.money -= stationPartPrice(state)!;
      buildStationPart(state);
      emit({ type: 'station-part-built', parts: state.stationParts });
      break;
    case 'stop':
      setArrival(state, 'stopping', emit);
      break;
    case 'let-go':
      setArrival(state, canLetGo(state) ? 'letting-go' : 'running', emit);
      break;
    case 'cut':
      state.offered = drawKeepsakes(state);
      setArrival(state, 'cut', emit);
      break;
    case 'next-run':
      state.countries.push(countryOf(state));
      if (command.keepsake !== null) state.keepsakes.push(command.keepsake);
      beginAnew(state, emit);
      break;
    case 'begin-again':
      beginAnew(state, emit);
      break;
    case 'time-away': {
      const paid = fareForTimeAway(state, command.seconds);
      state.money += paid;
      if (paid > 0) emit({ type: 'time-away-paid', seconds: command.seconds, paid });
      break;
    }
  }
  return result;
}

/** Advances the state by exactly one tick. */
export function tickState(state: SimState, emit: Emit): void {
  state.tick += 1;
  if (hasArrived(state)) {
    for (const strip of state.strips) strip.moved = strip.speed = 0;
    return;
  }
  countSecond(state);
  chargeMachines(state);

  const main = mainStrip(state);
  const mountains = state.strips.find((strip) => strip.id === MOUNTAINS);
  const { cells, arrives } = state.arrival === 'running' ? { cells: beltCells(state), arrives: false } : approach(state, emit);
  const step = (strip: Strip) => () => {
    landStep(state, strip, emit);
    watch(state, strip, emit);
  };
  const firstMovement = main.steps === cellCount(main) && main.phase === 0 && !main.joined;
  const rollBefore = main.roll;
  // The last cell must not be missed by the rounding of fractions.
  moveStrip(main, arrives ? cells + 1e-9 : cells, step(main));
  if (arrives) main.phase = 0;
  main.speed = cells * TICKS_PER_SECOND;
  if (mountains) {
    moveStrip(mountains, main.moved * MOUNTAIN_SPEED_SHARE, step(mountains));
    mountains.speed = main.speed * MOUNTAIN_SPEED_SHARE;
  }

  if (firstMovement && main.moved > 0) {
    state.money += tuning.fares.firstMoveTip;
    emit({ type: 'first-movement', paid: tuning.fares.firstMoveTip });
  }
  if (arrives) setArrival(state, 'arrived', emit);
  if (!main.joined) watchRoll(state, main, rollBefore, emit);
  if (!state.locomotive || !state.unlocked.includes('flocker')) firstMinute(state, main, emit);
}

/** How far the belt moves in this tick. The crank runs on for a moment after each pull. */
function beltCells(state: SimState): number {
  const cells = (state.regulator * CELLS_PER_SECTION) / 60 / TICKS_PER_SECOND;
  if (state.locomotive) return cells;
  const turned = Math.min(cells, state.cranked);
  state.cranked -= turned;
  return turned;
}

/** The first two dust sheets fall by themselves, and the first grass wakes the locomotive. */
function firstMinute(state: SimState, main: Strip, emit: Emit): void {
  const canAfford = (kind: string) => !state.unlocked.includes(kind) && state.money >= machinePrice(state, kind);
  if (canAfford('crimper')) unlock(state, 'crimper', emit);
  if (owned(state, 'crimper') > 0 && canAfford('flocker')) unlock(state, 'flocker', emit);
  if (!state.locomotive && !['', BARE].includes(main.passed[0]!)) {
    state.locomotive = true;
    state.cranked = 0;
    emit({ type: 'locomotive-started' });
  }
}

/** Rings the bell as the roll runs down. When it is empty, the splice happens by itself. */
function watchRoll(state: SimState, main: Strip, before: number, emit: Emit): void {
  for (const [i, share] of tuning.belt.rollWarningShares.entries()) {
    const cells = rollCells(state) * share;
    if (before > cells && main.roll <= cells) emit({ type: 'roll-low', warning: i + 1 });
  }
  if (main.roll === 0) splice(state, emit);
}

function unlock(state: SimState, id: string, emit: Emit): void {
  state.unlocked.push(id);
  if (id === 'undercroft') {
    const main = mainStrip(state);
    changeLength(state, main, openPath(true), 0);
  }
  if (id === 'mountain-strip') {
    const mountains = { ...createStrip({ id: MOUNTAINS, path: mountainPath(), joined: true }), nets: emptyNets() };
    seedNewCells(state, mountains);
    state.strips.push(mountains);
  }
  emit({ type: 'unlocked', id });
}

/** Stitches the tail to the head. What passengers remember starts afresh. */
function splice(state: SimState, emit: Emit): void {
  // Whoever has not opened the Undercroft by now gets it with the splice.
  if (!state.unlocked.includes('undercroft')) unlock(state, 'undercroft', emit);
  const main = mainStrip(state);
  changeLength(state, main, loopPath(SLACK_AT_SPLICE), cellCount(main));
  main.joined = true;
  main.roll = 0;
  main.seenLast.fill('');
  main.seenBefore.fill('');
  main.passed = ['', ''];
  state.splicedAt = main.steps;
  emit({ type: 'spliced' });
  unlock(state, 'splice', emit);
  unlock(state, 'shaker', emit);
}

function changeLength(state: SimState, strip: Strip, path: Strip['path'], place: number): void {
  changePath(strip, path, place);
  seedNewCells(state, strip);
}

function endOfReturn(main: Strip): number {
  return pieceStart(main.path, slackOf(main.path) > 0 ? 'slack-out' : 'tension-wheel')!;
}

/** Gives cells that have just come into being the seed that varies their looks. */
function seedNewCells(state: SimState, { land }: Strip): void {
  for (const [slot, seed] of land.seed.entries()) if (seed === 0) land.seed[slot] = randomSeed(state);
}

/** Why a kind of machine cannot stand somewhere, whether or not the bay is free. */
function spotRefusal(state: ReadonlyState, kind: string, { strip, run, bay }: Spot): Refusal | null {
  const path = state.strips.find((s) => s.id === strip)?.path;
  const fault = path ? bayFault(path, run, bay) : 'no-such-bay';
  if (!path || fault) return fault;
  const { upright, hanging } = MACHINES.get(kind)!;
  return (isUpright(path, run) ? upright : hanging) ? null : 'wrong-way-up';
}

function machineAt<S extends SimState | ReadonlyState>(state: S, spot: Spot): S['machines'][number] | undefined {
  return state.machines.find((m) => m.strip === spot.strip && m.run === spot.run && m.bay === spot.bay);
}

function findMachine<S extends SimState | ReadonlyState>(state: S, id: number): S['machines'][number] | undefined {
  return state.machines.find((machine) => machine.id === id);
}

function isUpgrade(id: string): id is Upgrade {
  return UPGRADES.includes(id as Upgrade);
}

/** Untyped callers and saves can hand over anything. */
export function isPegs(value: unknown): value is boolean[] {
  return Array.isArray(value) && value.length === PEGS && value.every((peg) => typeof peg === 'boolean');
}
