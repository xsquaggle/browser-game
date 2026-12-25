/**
 * What happens to the land each time a strip has moved on by one cell: the strip turns over,
 * things fall, hoists lift them out of the nets and machines work. "The belt rules" in docs/game-bible.md.
 */
import { HOIST_REACH, MACHINES, SET_TICKS, UPGRADE_NUMBERS, tuning } from './numbers.ts';
import { bayPlace } from './path.ts';
import { nextRandom } from './random.ts';
import { shakenLanding, shedOf } from './shed.ts';
import type { Landing } from './shed.ts';
import { cellNumber, pegAt, slotAt } from './strip.ts';
import { CELLS_PER_SECTION, THINGS } from './types.ts';
import type { DeepReadonly, Machine, Outcome, SimEvent, SimState, Strip, Thing } from './types.ts';

export type Emit = (event: SimEvent) => void;

const MAX_CHARGE = tuning.machines.chargeMaxSections * CELLS_PER_SECTION;

/** Heights of the cells of a hill, so that pegged sections roll. Any of them counts as a hill. */
const HILL = [38, 62, 84, 97, 100, 90, 70, 46];

const SET_AT = { tree: 'treeSetAt', house: 'houseSetAt', sheep: 'sheepSetAt' } as const;
/** What each kind of machine stands on the land. The others work on the land itself. */
export const STANDS: Readonly<Record<string, Thing>> = { planter: 'tree', 'village-press': 'house', shepherd: 'sheep' };

/** Seeds of new cells, which only vary their looks and which trees a press spares. */
export function randomSeed(state: SimState): number {
  return Math.floor(nextRandom(state) * 65536);
}

/** Lets every machine get ready for more work. */
export function chargeMachines(state: SimState): void {
  const oil = UPGRADE_NUMBERS.oil.levels[state.levels.oil]!;
  for (const machine of state.machines) {
    machine.charge = Math.min(MAX_CHARGE, machine.charge + MACHINES.get(machine.kind)!.cellsPerTick * oil);
  }
}

/** Call once each time a strip has moved on by one cell. */
export function landStep(state: SimState, strip: Strip, emit: Emit): void {
  if (!strip.joined) strip.land.seed[slotAt(strip, 0)] = randomSeed(state);
  for (const { place, landing } of shedOf(strip).turns) turnOver(state, strip, place, landing, emit);
  hoist(state, strip);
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
  const event = { type: 'thing-fell', thing, cause, strip: strip.id, place, at } as const;
  if (onto === 'land') {
    emit({ ...event, onto: stand(state, strip, slotAt(strip, at), thing) ? 'land' : 'boards' });
  } else {
    if (onto === 'net') strip.nets[thing][at]! += 1;
    emit({ ...event, onto });
  }
}

/** Stands a thing on a cell, if there is grass and room. It begins to set. */
function stand(state: SimState, strip: Strip, slot: number, thing: Thing): boolean {
  const { land } = strip;
  if (land.grass[slot] === 0 || land[thing][slot] !== 0) return false;
  land[thing][slot] = 1;
  land.torn[slot] = 0;
  land[SET_AT[thing]][slot] = state.tick + Math.round(SET_TICKS[thing] * UPGRADE_NUMBERS.paste.levels[state.levels.paste]!);
  return true;
}

function work(state: SimState, strip: Strip, machine: Machine, emit: Emit): void {
  const { id: machineId, kind, run, bay } = machine;
  const place = bayPlace(strip.path, run, bay)!;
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

/** Lifts things out of the nets, each to the nearest machine that has a use and room for it. */
function hoist(state: SimState, strip: Strip): void {
  for (const thing of THINGS) {
    for (const [bay, lying] of strip.nets[thing].entries()) {
      for (let left = lying; left > 0; left--) {
        const machine = nearest(state, strip, thing, bay);
        if (!machine) break;
        strip.nets[thing][bay]! -= 1;
        machine.charge += 1;
      }
    }
  }
}

function nearest(state: SimState, strip: Strip, thing: Thing, bay: number): Machine | null {
  let best: Machine | null = null;
  let nearer = HOIST_REACH + 1;
  for (const machine of state.machines) {
    if (machine.strip !== strip.id || STANDS[machine.kind] !== thing || machine.charge > MAX_CHARGE - 1) continue;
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
  // The Crimper presses either way: a peg makes a hill, and none makes the ground flat.
  if (machine.kind !== 'crimper' && !machine.pegs[pegAt(strip, place)]) return 'off';
  if (!hasWork(strip, machine.kind, slot)) return 'spared';
  return charge >= 1 ? 'struck' : 'busy';
}

/** Whether a machine would change anything on a cell. If not, it saves the stroke. */
function hasWork({ land }: DeepReadonly<Strip>, kind: string, slot: number): boolean {
  if (land.station[slot] !== 0) return false;
  const stands = land.tree[slot] !== 0 || land.house[slot] !== 0 || land.sheep[slot] !== 0;
  switch (kind) {
    case 'crimper':
      return !stands;
    case 'flocker':
      return land.grass[slot] === 0;
    case 'weather-loft':
      return land.snow[slot] === 0;
    case 'shaker':
      return stands || land.grass[slot] !== 0 || land.ground[slot] !== 0;
    default:
      return land[STANDS[kind]!][slot] === 0;
  }
}

/** Which trees a Village Press flattens. Always the same ones, so that the picture is steady. */
function flattens(seed: number): boolean {
  return seed % 100 < tuning.machines.pressFlattensTrees * 100;
}

/** Does the work. Returns whether it took. */
function strike(state: SimState, strip: Strip, { kind, run, bay, pegs }: Machine, place: number, emit: Emit): boolean {
  const { land } = strip;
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
    case 'shaker': {
      const landing = shakenLanding(strip.path, run, bay);
      for (const thing of THINGS) if (land[thing][slot] !== 0) fall(state, strip, place, thing, 'shaken', landing, emit);
      land.ground[slot] = land.grass[slot] = land.snow[slot] = 0;
      return true;
    }
    case 'village-press':
      if (land.tree[slot] !== 0 && flattens(land.seed[slot]!)) land.tree[slot] = land.treeSetAt[slot] = 0;
      return stand(state, strip, slot, 'house');
    default:
      return stand(state, strip, slot, STANDS[kind]!);
  }
}
