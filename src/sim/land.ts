/**
 * What happens to the land each time a strip has moved on by one cell: the strip turns over,
 * things fall, hoists lift them out of the nets and machines work. "The belt rules" in docs/game-bible.md.
 */
import { hurry } from './ending.ts';
import { FITTINGS, HOIST_REACH, SET_TICKS, tuning } from './numbers.ts';
import type { Fitting } from './numbers.ts';
import { bayPlace } from './path.ts';
import { nextRandom } from './random.ts';
import { MAIN, shakenLanding, shedOf } from './shed.ts';
import type { Landing } from './shed.ts';
import { cellNumber, pegAt, placeOf, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, SHAFT_RUNS, THINGS, TICKS_PER_SECOND } from './types.ts';
import type { DeepReadonly, Feel, Machine, Outcome, SimEvent, SimState, Strip, Thing } from './types.ts';
import { machinePace } from './works.ts';

export type Emit = (event: SimEvent) => void;

const MAX_CHARGE = tuning.machines.chargeMaxSections * CELLS_PER_SECTION;

/** Heights of the cells of a hill, so that pegged sections roll. Any of them counts as a hill. */
export const HILL = [38, 62, 84, 97, 100, 90, 70, 46];

/** Where the land keeps the tick at which each kind of thing sets. */
export const SET_AT = { tree: 'treeSetAt', house: 'houseSetAt', sheep: 'sheepSetAt' } as const;
/** What each kind of machine stands on the land. The others work on the land itself. */
export const STANDS: Readonly<Record<string, Thing>> = { planter: 'tree', 'village-press': 'house', shepherd: 'sheep' };

/** Seeds of new cells, which only vary their looks and which trees a press spares. */
export function randomSeed(state: SimState): number {
  return Math.floor(nextRandom(state) * 65536);
}

const fittingOf = ({ fitting }: DeepReadonly<Pick<Machine, 'fitting'>>): Fitting | undefined =>
  (fitting === null ? undefined : FITTINGS.get(fitting));

/** Lets every machine get ready for more work, at so many times its pace. Hoists can bring it as much again, and no more. */
export function chargeMachines(state: SimState, times: number): void {
  for (const machine of state.machines) {
    const cells = (times * machinePace(state, machine.kind, machine) * CELLS_PER_SECTION) / 60 / TICKS_PER_SECOND;
    machine.charge = Math.min(MAX_CHARGE, machine.charge + cells);
    machine.lift = Math.min(CELLS_PER_SECTION, machine.lift + cells);
  }
}

/** Lets each shaft turn the way it is set, as soon as a new section begins to pass the machines. */
function changeGear(state: SimState, main: Strip, emit: Emit): void {
  // Bays are a section apart all along the strip, so sections begin at all of them together.
  if (cellNumber(main, shedOf(main).window) % CELLS_PER_SECTION !== 0) return;
  for (const run of SHAFT_RUNS) {
    const shaft = state.shafts[run];
    if (shaft.fast === shaft.setFast) continue;
    shaft.fast = shaft.setFast;
    emit({ type: 'shaft-changed', run, fast: shaft.fast });
  }
}

/** Call once each time a strip has moved on by one cell. */
export function landStep(state: SimState, strip: Strip, emit: Emit): void {
  if (!strip.joined) strip.land.seed[slotAt(strip, 0)] = randomSeed(state);
  for (const { place, landing } of shedOf(strip).turns) turnOver(state, strip, place, landing, emit);
  hoist(state, strip, emit);
  if (strip.id === MAIN) changeGear(state, strip, emit);
  for (const machine of state.machines) if (machine.strip === strip.id) work(state, strip, machine, emit);
}

/** Snow slides off, and whatever has not set comes loose and leaves a hole. */
function turnOver(state: SimState, strip: Strip, place: number, landing: Landing, emit: Emit): void {
  const { land } = strip;
  const slot = slotAt(strip, place);
  land.snow[slot] = 0;
  for (const thing of THINGS) {
    if (land[thing][slot] !== 0 && land[SET_AT[thing]][slot]! > state.tick) {
      fall(state, strip, place, thing, 'unset', landing, emit);
      land.torn[slot] = THINGS.indexOf(thing) + 1;
    }
  }
}

function fall(state: SimState, strip: Strip, place: number, thing: Thing, cause: 'unset' | 'shaken', { onto, at }: Landing, emit: Emit): void {
  const slot = slotAt(strip, place);
  strip.land[thing][slot] = 0;
  strip.land[SET_AT[thing]][slot] = 0;
  // On a loop, the blade of a plough in the first bay stands ahead of place 0, which is on the last cell.
  const event = { type: 'thing-fell', thing, cause, strip: strip.id, place: placeOf(strip, slot), at } as const;
  if (onto === 'land') {
    emit({ ...event, onto: stand(state, strip, slotAt(strip, at), thing) ? 'land' : 'boards' });
  } else {
    if (onto === 'net') strip.nets[thing][at]! += 1;
    emit({ ...event, onto });
  }
}

/** Stands a thing on a cell, if there is grass and room. It begins to set. */
function stand(state: SimState, strip: Strip, slot: number, thing: Thing, setMultiplier = 1): boolean {
  const { land } = strip;
  if (land.grass[slot] === 0 || land[thing][slot] !== 0) return false;
  land[thing][slot] = 1;
  land.torn[slot] = 0;
  land[SET_AT[thing]][slot] = state.tick + Math.floor(Math.round(SET_TICKS[thing] * setMultiplier) / hurry(state));
  return true;
}

/** Lets whatever is still loose set so many times sooner. */
export function setSooner(state: SimState, times: number): void {
  for (const { land } of state.strips) {
    for (const field of Object.values(SET_AT)) {
      land[field] = land[field].map((at) => (at > state.tick ? state.tick + Math.floor((at - state.tick) / times) : at));
    }
  }
}

function work(state: SimState, strip: Strip, machine: Machine, emit: Emit): void {
  const { id: machineId, kind, run, bay } = machine;
  const place = bayPlace(strip.path, run, bay)!;
  shove(state, strip, machine, place, emit);
  const outcome = outcomeAt(strip, machine, place, machine.charge);
  let took = false;
  if (outcome === 'struck') {
    machine.charge -= 1;
    machine.struckAt = state.tick;
    strip.land.torn[slotAt(strip, place)] = 0;
    took = strike(state, strip, machine, place, emit);
  }
  emit({ type: 'machine-beat', outcome, took, machineId, kind, strip: strip.id, run, bay, place, step: strip.steps });
}

/** The blade of a plough stands ahead of its machine and needs no stroke. The machine then finds the land bare. */
function shove(state: SimState, strip: Strip, machine: Machine, place: number, emit: Emit): void {
  const ahead = fittingOf(machine)?.shovesAhead;
  if (!ahead || (!strip.joined && place < ahead)) return;
  const slot = slotAt(strip, place - ahead);
  if (machine.pegs[pegAt(strip, place - ahead)] && strip.land.station[slot] === 0) takeOff(state, strip, machine, place - ahead, ahead, emit);
}

/** Takes off whatever stands on a cell. */
function takeOff(state: SimState, strip: Strip, { run, bay }: Machine, place: number, ahead: number, emit: Emit): void {
  const landing = shakenLanding(strip.path, run, bay, ahead);
  for (const thing of THINGS) if (strip.land[thing][slotAt(strip, place)] !== 0) fall(state, strip, place, thing, 'shaken', landing, emit);
}

/** Lifts things out of the nets, each to the nearest machine that has a use and room for it. */
function hoist(state: SimState, strip: Strip, emit: Emit): void {
  for (const thing of THINGS) {
    for (const [bay, lying] of strip.nets[thing].entries()) {
      for (let left = lying; left > 0; left--) {
        const machine = nearest(state, strip, thing, bay);
        if (!machine) break;
        strip.nets[thing][bay]! -= 1;
        machine.charge += 1;
        machine.lift -= 1;
        emit({ type: 'thing-hoisted', thing, strip: strip.id, bay, machineId: machine.id });
      }
    }
  }
}

function nearest(state: SimState, strip: Strip, thing: Thing, bay: number): Machine | null {
  let best: Machine | null = null;
  let nearer = HOIST_REACH + 1;
  for (const machine of state.machines) {
    if (machine.strip !== strip.id || STANDS[machine.kind] !== thing) continue;
    if (machine.lift < 1 || machine.charge > MAX_CHARGE - 1) continue;
    const away = Math.abs(machine.bay - bay);
    if (away < nearer) [best, nearer] = [machine, away];
  }
  return best;
}

/**
 * What a machine does with a cell that arrives when it has a certain charge. Animations ask
 * this for the cell one place before the machine, to swing before they strike.
 */
export function outcomeAt(strip: DeepReadonly<Strip>, machine: DeepReadonly<Machine>, place: number, charge: number): Outcome {
  const slot = slotAt(strip, place);
  if (!machine.pegs[pegAt(strip, place)] && !worksWithoutPeg(machine)) return 'off';
  if (fittingOf(machine)?.feels.length && !finds(strip, machine.feels, slot)) return 'held';
  if (!hasWork(strip, machine, slot)) return 'spared';
  return charge >= 1 ? 'struck' : 'busy';
}

/** Whether a machine works where its peg is out as well. A Crimper presses the ground flat there, unless it has a plough. */
export function worksWithoutPeg(machine: DeepReadonly<Pick<Machine, 'kind' | 'fitting'>>): boolean {
  return machine.kind === 'crimper' && !fittingOf(machine)?.shovesAhead;
}

/** What a feeler finds on a cell, just before the stroke. */
function finds({ land }: DeepReadonly<Strip>, feels: Feel, slot: number): boolean {
  switch (feels) {
    case 'clear':
      return THINGS.every((thing) => land[thing][slot] === 0);
    case 'taken':
      return THINGS.some((thing) => land[thing][slot] !== 0);
    case 'hill':
      return land.ground[slot] !== 0;
    case 'flat':
      return land.ground[slot] === 0;
  }
}

/** Whether a machine would change anything on a cell. If not, it saves the stroke. */
function hasWork({ land }: DeepReadonly<Strip>, machine: DeepReadonly<Machine>, slot: number): boolean {
  if (land.station[slot] !== 0) return false;
  const stands = land.tree[slot] !== 0 || land.house[slot] !== 0 || land.sheep[slot] !== 0;
  switch (machine.kind) {
    case 'crimper':
      return !stands;
    case 'flocker':
      return land.grass[slot] === 0;
    case 'weather-loft':
      return land.snow[slot] === 0;
    case 'shaker':
      return stands || (!fittingOf(machine)?.keepsGround && (land.grass[slot] !== 0 || land.ground[slot] !== 0));
    default:
      return land[STANDS[machine.kind]!][slot] === 0;
  }
}

/** Which trees a Village Press flattens. Always the same ones, so that the picture is steady. */
function flattens(seed: number): boolean {
  return seed % 100 < tuning.machines.pressFlattensTrees * 100;
}

/** Does the work. Returns whether it took. */
function strike(state: SimState, strip: Strip, machine: Machine, place: number, emit: Emit): boolean {
  const { land } = strip;
  const { kind, pegs } = machine;
  const fitting = fittingOf(machine);
  const slot = slotAt(strip, place);
  switch (kind) {
    case 'crimper':
      land.ground[slot] = pegs[pegAt(strip, place)] ? HILL[cellNumber(strip, place) % CELLS_PER_SECTION]! : 0;
      land.grass[slot] = land.snow[slot] = 0;
      return true;
    case 'flocker':
      land.grass[slot] = 1;
      return true;
    case 'weather-loft':
      land.snow[slot] = 1;
      return true;
    case 'shaker':
      takeOff(state, strip, machine, place, 0, emit);
      if (!fitting?.keepsGround) land.ground[slot] = land.grass[slot] = land.snow[slot] = 0;
      return true;
    case 'village-press':
      if (land.tree[slot] !== 0 && flattens(land.seed[slot]!)) land.tree[slot] = land.treeSetAt[slot] = 0;
      return stand(state, strip, slot, 'house', fitting?.setSecondsMultiplier);
    default:
      return stand(state, strip, slot, STANDS[kind]!, fitting?.setSecondsMultiplier);
  }
}
