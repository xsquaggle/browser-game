/**
 * What the fittings of machines add to the sound of the works, worked out from every machine's
 * beat. Knows no browser, so it can be tested.
 */
import type { MachineBeat, ReadonlyState } from '../sim/index.ts';
import { fittingSounds } from './catalogue.ts';
import type { FittingSound } from './sound.ts';

/** A sound that a fitting makes at one beat of its machine. */
export interface FittingBlow {
  sound: FittingSound;
  /** Cells after the machine's own contact, and seconds after that. */
  cells: number;
  seconds: number;
  gain: number;
  rate: number;
}

/** The signal arm starts to move half a cell before the contact, and takes this many seconds to its stop. */
const ARM = { cells: -0.5, seconds: 0.12 } as const;

export class Fittings {
  /** Machines whose signal arm is down, which lets them work. */
  readonly #down = new Map<number, boolean>();

  /** What to play for this beat besides the machine's own blow. */
  beat({ machineId, outcome }: MachineBeat, state: ReadonlyState): FittingBlow | undefined {
    const id = state.machines.find((machine) => machine.id === machineId)?.fitting;
    const sound = id ? fittingSounds.get(id) : undefined;
    if (sound?.when !== 'signal') this.#down.delete(machineId);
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
