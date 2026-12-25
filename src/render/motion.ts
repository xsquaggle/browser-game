import { CELLS_PER_SECTION, PEGS, TICKS_PER_SECOND, outcomeAt } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState, Strip } from '../sim/index.ts';
import type { AnimationInput } from '../techart/animation.ts';

const GOLDEN = 0.618033988749895;
/** Seconds that a lamp takes to come up or go out. */
const LAMP_EASE = 0.15;

/** The moment on screen, which runs up to one tick behind the simulation. */
export interface Moment {
  /** In ticks, with a fraction. */
  now: number;
  /** Ticks since the last frame. 0 for a frame drawn twice, large after a fast-forward. */
  passed: number;
}

/** Cells a strip has moved at the moment on screen. Everything that rides on it uses this. */
export function travelOf(strip: DeepReadonly<Strip>, alpha: number): number {
  return strip.steps + strip.phase - strip.moved * (1 - alpha);
}

/** Inputs for something that is not a machine. */
export function idleInput(): AnimationInput {
  return {
    time: 0, travel: 0, speed: 0, phase: 0,
    beat: 0, striking: 0, sinceStrike: 1e6, cellsSinceStrike: 1e6, charge: 1, working: 0,
    across: 0, rise: 0, amount: 0,
    mood: 'looking', moodBefore: 'looking', sinceMood: 1e6, side: 1,
  };
}

/** Works out where each machine is in its stroke. */
export class MachineMotions {
  readonly #motions = new Map<number, MachineMotion>();
  #strips: ReadonlyState['strips'] | null = null;

  /** Call once per frame, before input(). */
  sync(state: ReadonlyState): void {
    // A loaded save is another object, and nothing remembered applies to it.
    if (state.strips !== this.#strips) this.#motions.clear();
    this.#strips = state.strips;
    if (this.#motions.size <= state.machines.length) return;
    const alive = new Set(state.machines.map((machine) => machine.id));
    for (const id of this.#motions.keys()) if (!alive.has(id)) this.#motions.delete(id);
  }

  /**
   * `place` is where on the strip the machine works, and `strikeAt` the fraction of a cell at
   * which this kind's tool touches the land.
   */
  input(machine: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number, tick: number, alpha: number, moment: Moment, strikeAt: number): AnimationInput {
    let motion = this.#motions.get(machine.id);
    if (!motion) {
      motion = new MachineMotion(machine);
      this.#motions.set(machine.id, motion);
    }
    return motion.at(machine, strip, place, tick, alpha, moment, strikeAt);
  }
}

/**
 * The simulation strikes on the step, at the start of a cell, and says so at once. On screen
 * the tool comes down a fraction of a cell later. This keeps track of what lies between.
 */
class MachineMotion {
  readonly #input = idleInput();
  /** Tick of the last strike the simulation has told of. */
  #struckAt = 0;
  /** Steps at which it struck, but whose contact has not been shown yet. At speed there can be two. */
  #pending: number[] = [];
  /** The last contact that has been shown, in cells and in ticks. */
  #shown = -Infinity;
  #shownAt = -Infinity;
  /** Charge gained per tick, as last seen. */
  #rate = 0;
  #seenTick = -1;
  #seenCharge = 1;

  constructor(machine: DeepReadonly<Machine>) {
    this.#input.phase = (machine.id * GOLDEN) % 1;
    this.#input.charge = Math.min(1, machine.charge);
  }

  at(machine: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number, tick: number, alpha: number, { now, passed }: Moment, strikeAt: number): AnimationInput {
    const input = this.#input;
    const perTick = strip.moved;
    const travel = travelOf(strip, alpha);
    const frame = passed;

    if (tick !== this.#seenTick) {
      const gained = (machine.charge - this.#seenCharge) / Math.max(1, tick - this.#seenTick);
      if (this.#seenTick >= 0 && gained > 0) this.#rate = gained;
      this.#seenTick = tick;
      this.#seenCharge = machine.charge;
    }
    if (machine.struckAt !== this.#struckAt) {
      this.#struckAt = machine.struckAt;
      // The strike came right after a step, so whole steps have passed since.
      const ago = Math.ceil((tick - machine.struckAt) * perTick - strip.phase - 1e-6);
      this.#pending.push(strip.steps - Math.max(0, ago));
    }
    while (this.#pending[0]! + strikeAt <= travel) {
      this.#shown = this.#pending.shift()! + strikeAt;
      this.#shownAt = perTick > 0 ? now - (travel - this.#shown) / perTick : now;
      input.charge = 0;
      passed = now - this.#shownAt;
    }

    input.time = now / TICKS_PER_SECOND;
    input.travel = travel;
    input.speed = perTick * TICKS_PER_SECOND;
    input.beat = travel - strikeAt - Math.floor(travel - strikeAt);
    input.sinceStrike = Math.min(1e6, (now - this.#shownAt) / TICKS_PER_SECOND);
    input.cellsSinceStrike = Math.min(1e6, travel - this.#shown);
    input.charge = Math.min(1, input.charge + this.#rate * passed);

    const step = Math.floor(travel - strikeAt) + 1;
    if (this.#pending.includes(step)) input.striking = 1;
    else if (step <= strip.steps) input.striking = 0;
    else {
      const wait = perTick > 0 ? (step - strip.steps - strip.phase) / perTick : Infinity;
      const charge = machine.charge + this.#rate * wait + 1e-6;
      // The cell that will be under the tool then is still a little way off.
      input.striking = perTick > 0 && outcomeAt(strip, machine, place - (step - strip.steps), charge) === 'struck' ? 1 : 0;
    }

    const target = perTick > 0 && isOn(machine, Math.floor(travel) - place) ? 1 : 0;
    input.working += (target - input.working) * (1 - Math.exp(-frame / (LAMP_EASE * TICKS_PER_SECOND)));
    return input;
  }
}

/** Whether a machine's peg is on for the cell with this running number. */
function isOn(machine: DeepReadonly<Machine>, cell: number): boolean {
  return machine.pegs[Math.floor(cell / CELLS_PER_SECTION) % PEGS] ?? true;
}
