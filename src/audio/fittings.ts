/**
 * What the fittings of machines add to the sound of the works, worked out from every machine's
 * beat. Knows no browser, so it can be tested.
 */
import { bayPlace, pegAt } from '../sim/index.ts';
import type { MachineBeat, ReadonlyState, ThingFell } from '../sim/index.ts';
import { fittingSounds } from './catalogue.ts';
import type { FittingSound } from './sound.ts';
import { around } from './spots.ts';

/** A sound that a fitting makes at one beat of its machine. */
export interface FittingBlow {
  sound: FittingSound;
  /** Cells after the machine's own contact, and seconds after that. */
  cells: number;
  seconds: number;
  gain: number;
  rate: number;
}

type Machine = ReadonlyState['machines'][number];

/** The signal arm starts to move half a cell before the contact, and takes this many seconds to its stop. */
const ARM = { cells: -0.5, seconds: 0.12 } as const;

export class Fittings {
  /** Machines whose signal arm is down, which lets them work. */
  readonly #down = new Map<number, boolean>();

  /** The sound of the machine's own blows, if what it carries changes them. */
  replaces(machineId: number, state: ReadonlyState): FittingSound | undefined {
    const sound = carried(machineId, state);
    return sound?.when === 'instead' ? sound : undefined;
  }

  /** The machine whose fitting pushed this thing off the land. */
  shover({ cause, strip, place }: ThingFell, state: ReadonlyState): { sound: FittingSound; machine: Machine } | undefined {
    const under = state.strips.find(({ id }) => id === strip);
    if (cause !== 'shaken' || !under) return undefined;
    for (const machine of state.machines) {
      const sound = carried(machine.id, state);
      if (machine.strip !== strip || sound?.when !== 'shoved') continue;
      // Near the seam of a loop, the blade stands before the seam and its machine after it.
      if (bayPlace(under.path, machine.run, machine.bay) === around(under, place + (sound.cellsAhead ?? 0))) return { sound, machine };
    }
    return undefined;
  }

  /** A blade stays down for as long as pegs are in. */
  #comesDown(cellsAhead: number, { machineId, strip: id, place, step }: MachineBeat, { machines, strips }: ReadonlyState): boolean {
    const machine = machines.find((candidate) => candidate.id === machineId);
    const strip = strips.find((candidate) => candidate.id === id);
    if (!machine || !strip) return false;
    // A slow frame can bring several cells at once, and the strip is then further on than this beat.
    const since = strip.steps - step;
    const pegIn = (ahead: number) => machine.pegs[pegAt(strip, place + since - ahead)] === true;
    return pegIn(cellsAhead) && !pegIn(cellsAhead - 1);
  }

  /** What to play for this beat besides the machine's own blow. */
  beat(event: MachineBeat, state: ReadonlyState): FittingBlow | undefined {
    const { machineId, outcome } = event;
    const sound = carried(machineId, state);
    if (sound?.when !== 'signal') this.#down.delete(machineId);
    if (sound?.lands && this.#comesDown(sound.cellsAhead ?? 0, event, state)) {
      const { recording, level } = sound.lands;
      return { sound: { ...sound, recording, level }, cells: 0, seconds: 0, gain: 1, rate: 1 };
    }
    if (sound?.when === 'struck' && outcome === 'struck') {
      return { sound, cells: sound.cellsLater ?? 0, seconds: 0, gain: 1, rate: 1 };
    }
    if (sound?.when === 'signal') {
      const down = outcome !== 'held' && outcome !== 'off';
      const before = this.#down.get(machineId);
      this.#down.set(machineId, down);
      // Where the arm stands when the machine is first heard of is no news.
      if (before === undefined || before === down) return undefined;
      return { sound, ...ARM, gain: down ? 1 : 0.55, rate: down ? 1 : 1.2 };
    }
    return undefined;
  }
}

function carried(machineId: number, { machines }: ReadonlyState): FittingSound | undefined {
  const id = machines.find((machine) => machine.id === machineId)?.fitting;
  return id ? fittingSounds.get(id) : undefined;
}
