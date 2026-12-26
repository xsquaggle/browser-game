/**
 * What every command does and what happens in a tick. docs/game-bible.md states the rules in
 * words. The land is in land.ts, the passengers in fares.ts, and prices and limits in works.ts.
 */
import {
  approach, buildStationPart, canLetGo, countryOf, drawKeepsakes, hasArrived, hurry, isBraking, setArrival,
} from './ending.ts';
import { BARE, countSecond, fareForTimeAway, watch } from './fares.ts';
import { HILL, STANDS, chargeMachines, landStep, randomSeed, setSooner } from './land.ts';
import type { Emit } from './land.ts';
import { canHangAt, firstNightBay, hasRoomForNight, nightBays } from './night.ts';
import {
  CELLS_PER_CRANK, FITTINGS, KEEPSAKES, MACHINES, MONEY_AT_START, MOUNTAIN_SPEED_SHARE, STATION_PRICES, WORN_HILLS,
  tuning,
} from './numbers.ts';
import {
  MAIN, MOUNTAINS, bayFault, emptyNets, isUpright, loopPath, mountainPath, openPath,
} from './shed.ts';
import { pieceStart } from './path.ts';
import { nextRandom } from './random.ts';
import { cellCount, changePath, createStrip, moveStrip, sectionOf } from './strip.ts';
import { CELLS_PER_SECTION, PEGS, SHAFT_RUNS, TICKS_PER_SECOND, UPGRADES } from './types.ts';
import type {
  Command, CommandResult, ReadonlyState, Refusal, Shaft, ShaftRun, SimState, Spot, Strip, Upgrade,
} from './types.ts';
import {
  fastRuns, fittingPrice, fittingRefund, hasSteamFor, isStationOffered, machinePrice, machineRefund, mainStrip,
  nextUnlock, nextUpgrade, owned, rollCells, speedLimits, stationPartPrice,
} from './works.ts';

/** A new game: bare boards under the window, the crank, and nothing in hand. */
export function createState(seed = 1): SimState {
  return beginRun({ tick: 0, random: seed >>> 0, nextId: 1, postcards: [], countries: [], keepsakes: [] });
}

export const slowShafts = () =>
  Object.fromEntries(SHAFT_RUNS.map((run) => [run, { setFast: false, fast: false }])) as Record<ShaftRun, Shaft>;

/** What outlasts a run. */
type Kept = Pick<SimState, 'tick' | 'random' | 'nextId' | 'postcards' | 'countries' | 'keepsakes'>;

function beginRun(kept: Kept): SimState {
  const state: SimState = {
    ...kept,
    strips: [{ ...createStrip({ id: MAIN, path: openPath(false), roll: rollCells(kept) }), nets: emptyNets() }],
    machines: [],
    money: MONEY_AT_START,
    unlocked: [],
    levels: { carriage: 0, boiler: 0, gearing: 0, shafts: 0 },
    shafts: slowShafts(),
    splicedAt: 0,
    night: null,
    nightPassed: '',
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
    if (machine) addMachine(state, machine, { strip: MAIN, run: 'stage', bay: bay - 1 }, true);
  }
  return state;
}

function beginAnew(state: SimState, emit: Emit): void {
  const { tick, random, nextId, postcards, countries, keepsakes } = state;
  Object.assign(state, beginRun({ tick, random, nextId, postcards, countries, keepsakes }));
  emit({ type: 'run-began', run: countries.length + 1 });
}

function addMachine(state: SimState, kind: string, { strip, run, bay }: Spot, given = false): number {
  const id = state.nextId++;
  const pegs = firstPegs(state, kind, strip);
  state.machines.push({
    id, kind, strip, run, bay, given, fitting: null, feels: 'clear', pegs, charge: CELLS_PER_SECTION, lift: 0, struckAt: 0,
  });
  return id;
}

/**
 * A new machine does what the last one of its kind on the strip does. The first one that stands things on
 * the land arrives with every other peg out, once there are peg drums: with all pegs in, a first Planter
 * would cover everything and make fares fall. It takes the side where fewer sections would get a third
 * thing, or else the side that others like it have left free.
 */
function firstPegs(state: SimState, kind: string, strip: string): boolean[] {
  const all = new Array<boolean>(PEGS).fill(true);
  if (!state.unlocked.includes('peg-drums')) return all;
  const others = state.machines.filter((machine) => machine.strip === strip);
  const last = others.findLast((machine) => machine.kind === kind);
  if (last) return [...last.pegs];
  if (!STANDS[kind]) return all;

  const usual = Array.from(tuning.machines.arrivalPegs, (peg) => peg === '1');
  const makers = others.filter((machine) => STANDS[machine.kind] || machine.kind === 'crimper');
  const things = all.map((_, peg) => new Set(makers.filter(({ pegs }) => pegs[peg]).map((machine) => machine.kind)).size);
  const full = (side: boolean) => things.filter((count, peg) => count >= 2 && usual[peg] === side).length;
  const standing = makers.filter((machine) => STANDS[machine.kind]);
  const inUse = (side: boolean) => standing.reduce((sum, { pegs }) => sum + pegs.filter((on, peg) => on && usual[peg] === side).length, 0);
  const better = full(true) - full(false) || inUse(true) - inUse(false);
  return better > 0 ? usual.map((on) => !on) : usual;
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
      return hasSteamFor(state, command.kind) ? null : 'steam';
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
    case 'fit': {
      const { id } = command;
      const machine = findMachine(state, command.machineId);
      const fitting = id === null ? null : FITTINGS.get(id);
      if (!machine || fitting === undefined || (fitting && !fitting.fits.includes(machine.kind))) return 'invalid';
      if (machine.fitting === id) return 'done';
      if (!fitting) return null;
      if (fitting.needs && !state.unlocked.includes(fitting.needs)) return 'locked';
      return fittingPrice(state, fitting.id) > state.money + fittingRefund(state, machine.fitting) ? 'money' : null;
    }
    case 'set-feeler': {
      const { fitting } = findMachine(state, command.machineId) ?? {};
      return fitting && FITTINGS.get(fitting)!.feels.includes(command.feels) ? null : 'invalid';
    }
    case 'set-shaft': {
      const { run, fast } = command;
      if (!SHAFT_RUNS.includes(run as ShaftRun) || typeof fast !== 'boolean') return 'invalid';
      if (state.shafts[run as ShaftRun].setFast === fast) return 'done';
      if (!fast) return null;
      const { used, available } = fastRuns(state);
      if (available === 0 || pieceStart(mainStrip(state).path, run) === null) return 'locked';
      return used < available ? null : 'shafts';
    }
    case 'hang-night':
      if (state.night === null) return 'locked';
      if (!canHangAt(command.bay)) return 'no-such-bay';
      if (command.bay === state.night) return 'done';
      return hasRoomForNight(state, command.bay) ? null : 'taken';
    case 'crank':
      return state.locomotive ? 'done' : null;
    case 'set-speed': {
      const { slowest, fastest } = speedLimits(state);
      const speed = command.sectionsPerMinute;
      if (!Number.isFinite(speed)) return 'invalid';
      if (!state.locomotive || isBraking(state)) return 'locked';
      return speed < slowest || speed > fastest ? 'out-of-range' : null;
    }
    case 'unlock': {
      if (state.unlocked.includes(command.id)) return 'done';
      const next = nextUnlock(state);
      if (next?.id !== command.id || !next.delivered) return 'locked';
      if (next.price > state.money) return 'money';
      return next.id === 'night-carriage' && firstNightBay(state) === undefined ? 'taken' : null;
    }
    case 'upgrade': {
      if (!isUpgrade(command.id)) return 'invalid';
      const next = nextUpgrade(state, command.id);
      if (!next) return 'done';
      // The brakes count on the speed that the gears allow.
      if (next.needs || (command.id === 'gearing' && isBraking(state))) return 'locked';
      return next.price > state.money ? 'money' : null;
    }
    case 'splice': {
      const main = mainStrip(state);
      if (main.joined) return 'done';
      return main.roll <= rollCells(state) * tuning.belt.rollWarningShares[0] ? null : 'locked';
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
      const machine = findMachine(state, command.machineId)!;
      const { id, kind } = machine;
      state.money += machineRefund(state, machine);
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
    case 'fit': {
      const { id } = command;
      const machine = findMachine(state, command.machineId)!;
      state.money += fittingRefund(state, machine.fitting) - (id === null ? 0 : fittingPrice(state, id));
      machine.fitting = id;
      emit({ type: 'fitted', machineId: machine.id, kind: machine.kind, id });
      break;
    }
    case 'set-feeler': {
      const machine = findMachine(state, command.machineId)!;
      machine.feels = command.feels;
      emit({ type: 'feeler-set', machineId: machine.id, kind: machine.kind, feels: machine.feels });
      break;
    }
    case 'set-shaft': {
      const run = command.run as ShaftRun;
      state.shafts[run].setFast = command.fast;
      emit({ type: 'shaft-set', run, fast: command.fast });
      break;
    }
    case 'hang-night':
      // Its passengers ride along, and compare the next section with the last one that they saw.
      state.night = command.bay;
      emit({ type: 'night-hung', bay: command.bay });
      break;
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
    case 'build-station-part':
      state.money -= stationPartPrice(state)!;
      buildStationPart(state);
      emit({ type: 'station-part-built', parts: state.stationParts });
      break;
    case 'stop':
      setArrival(state, 'stopping', emit);
      // The belt runs faster from now on. What sets in time for its next turn must still do so.
      setSooner(state, hurry(state));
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

  const main = mainStrip(state);
  const mountains = state.strips.find((strip) => strip.id === MOUNTAINS);
  const usual = beltCells(state);
  const { cells, arrives } = state.arrival === 'running' ? { cells: usual, arrives: false } : approach(state, emit);
  // After Stop the machines keep up with the belt, so that the land comes out as it did before.
  chargeMachines(state, state.arrival === 'running' ? 1 : Math.max(1, cells / usual));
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
  if (id === 'night-carriage') state.night = firstNightBay(state)!;
  if (id === 'mountain-strip') {
    const mountains = { ...createStrip({ id: MOUNTAINS, path: mountainPath(), joined: true }), nets: emptyNets() };
    seedNewCells(state, mountains);
    wearIn(state, mountains);
    state.strips.push(mountains);
  }
  emit({ type: 'unlocked', id });
}

/** Stitches the tail to the head. What passengers remember starts afresh. */
function splice(state: SimState, emit: Emit): void {
  // Whoever has not opened the Undercroft by now gets it with the splice.
  if (!state.unlocked.includes('undercroft')) unlock(state, 'undercroft', emit);
  const main = mainStrip(state);
  changeLength(state, main, loopPath(), cellCount(main));
  main.joined = true;
  main.roll = 0;
  main.seenLast.fill('');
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

/** Gives cells that have just come into being the seed that varies their looks. */
function seedNewCells(state: SimState, { land }: Strip): void {
  for (const [slot, seed] of land.seed.entries()) if (seed === 0) land.seed[slot] = randomSeed(state);
}

/** The mountains come second-hand, with old hills on them and nothing else. */
function wearIn(state: SimState, { land }: Strip): void {
  const from = Math.floor(nextRandom(state) * WORN_HILLS.length);
  land.ground.forEach((_, slot) => {
    if (WORN_HILLS[(from + sectionOf(slot)) % WORN_HILLS.length]) land.ground[slot] = HILL[slot % CELLS_PER_SECTION]!;
  });
}

/** Why a kind of machine cannot stand somewhere, whether or not the bay is free. */
function spotRefusal(state: ReadonlyState, kind: string, { strip, run, bay }: Spot): Refusal | null {
  const path = state.strips.find((s) => s.id === strip)?.path;
  const fault = path ? bayFault(path, run, bay) : 'no-such-bay';
  if (!path || fault) return fault;
  if (strip === MAIN && run === 'return' && state.night !== null && nightBays(state.night).includes(bay)) return 'train';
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
