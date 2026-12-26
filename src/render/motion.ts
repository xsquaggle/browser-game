import { CELLS_PER_SECTION, PEGS, TICKS_PER_SECOND, cellCount, outcomeAt } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState, Strip } from '../sim/index.ts';
import type { AnimationInput } from '../techart/animation.ts';

const GOLDEN = 0.618033988749895;
/**
 * A lamp lights its whole bay, so it must not blink. Its light opens in so many seconds and closes in so many,
 * and it switches once a second at most. A lamp that could not follow the pegs at that pace stays on.
 */
const LAMP = { opens: 0.2, closes: 0.4, rests: 1 };
/** Lamps side by side take up to this long to follow, each its own time, so that they never switch on the same frame. */
const LAMP_LATE = 0.3;

/** The moment on screen, which runs up to one tick behind the simulation. */
export interface Moment {
  /** In ticks, with a fraction. */
  now: number;
  /** Ticks since the last frame. 0 for a frame drawn twice, large after a fast-forward. */
  passed: number;
}

/** More ticks than this between two frames is a jump in time, and nothing plays its entrance. */
export const JUMP = 5;

/** Where a tool has to reach: metres from the middle of the strip to the front, and the height of the land. */
export interface Spot {
  across: number;
  rise: number;
}

/** Knows where on a cell a kind of machine sets down what it makes. Null if it makes nothing that stands. */
export interface Spots {
  spotOf(strip: DeepReadonly<Strip>, slot: number, machine: string): Spot | null;
}

/** Cells a strip has moved at the moment on screen. Everything that rides on it uses this. */
export function travelOf(strip: DeepReadonly<Strip>, alpha: number): number {
  return strip.steps + strip.phase - strip.moved * (1 - alpha);
}

const DOWN = { x: 0, y: -1, z: 0 } as const;

/** Inputs for something that is not a machine. */
export function idleInput(): AnimationInput {
  return {
    time: 0, travel: 0, speed: 0, phase: 0,
    beat: 0, striking: 0, sinceStrike: 1e6, cellsSinceStrike: 1e6, strikes: 0, charge: 1, working: 0,
    across: 0, rise: 0, amount: 0,
    padded: 0, sinceFitted: 1e6, under: 0, found: 0, seeks: 0,
    mood: 'looking', moodBefore: 'looking', sinceMood: 1e6, side: 1, toLever: 0.7,
    hangs: DOWN, trails: DOWN,
  };
}

/** Works out where each machine is in its stroke. */
export class MachineMotions {
  readonly #motions = new Map<number, MachineMotion>();
  readonly #spots: Spots | null;
  #strips: ReadonlyState['strips'] | null = null;

  /** Without `spots`, every tool reaches for flat land in the middle of the strip. */
  constructor(spots: Spots | null = null) {
    this.#spots = spots;
  }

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
      motion = new MachineMotion(machine, this.#spots);
      this.#motions.set(machine.id, motion);
    }
    return motion.at(machine, strip, place, tick, alpha, moment, strikeAt);
  }
}

const MIDDLE: Spot = { across: 0, rise: 0 };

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
  readonly #spots: Spots | null;
  /** The step of the strike that the tool reaches for or comes from, where that is, and where the tool was before. */
  #aimedAt = NaN;
  #aim: Spot = MIDDLE;
  #before: Spot = MIDDLE;
  /** Whether its lamp is on, for how many seconds, and for how long it has been wanted otherwise. */
  #lit = false;
  #sinceSwitch = Infinity;
  #waited = 0;

  constructor(machine: DeepReadonly<Machine>, spots: Spots | null) {
    this.#spots = spots;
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
      const struck = this.#pending.shift()!;
      this.#aimAt(struck, machine, strip, place);
      this.#shown = struck + strikeAt;
      this.#shownAt = perTick > 0 ? now - (travel - this.#shown) / perTick : now;
      input.strikes += 1;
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
      // In whole ticks, because machines get ready once in each, just before the strip moves.
      const wait = perTick > 0 ? Math.max(1, Math.ceil((step - strip.steps - strip.phase) / perTick - 1e-6)) : Infinity;
      const charge = machine.charge + this.#rate * wait + 1e-6;
      // The cell that will be under the tool then is still a little way off.
      input.striking = perTick > 0 && outcomeAt(strip, machine, place - (step - strip.steps), charge) === 'struck' ? 1 : 0;
    }

    if (input.striking === 1) this.#aimAt(step, machine, strip, place);
    const moved = this.#aimedAt === step ? smooth(input.beat * 2) : 1;
    input.across = this.#before.across + (this.#aim.across - this.#before.across) * moved;
    input.rise = this.#before.rise + (this.#aim.rise - this.#before.rise) * moved;

    const seconds = frame / TICKS_PER_SECOND;
    const sectionTakes = perTick > 0 ? CELLS_PER_SECTION / (perTick * TICKS_PER_SECOND) : Infinity;
    const wanted = perTick > 0 && (sectionTakes < LAMP.rests ? machine.pegs.some((on) => on) : isOn(machine, Math.floor(travel) - place));
    this.#sinceSwitch += seconds;
    this.#waited = wanted === this.#lit ? 0 : this.#waited + seconds;
    if (wanted !== this.#lit && this.#sinceSwitch >= LAMP.rests && this.#waited >= input.phase * LAMP_LATE) {
      this.#lit = wanted;
      this.#sinceSwitch = 0;
    }
    const change = seconds / (this.#lit ? LAMP.opens : -LAMP.closes);
    input.working = Math.min(1, Math.max(0, input.working + change));
    return input;
  }

  /** Looks up where a strike lands, once. */
  #aimAt(step: number, { kind }: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number): void {
    if (step === this.#aimedAt) return;
    this.#aimedAt = step;
    this.#before = { across: this.#input.across, rise: this.#input.rise };
    const cells = cellCount(strip);
    this.#aim = this.#spots?.spotOf(strip, (((step - place) % cells) + cells) % cells, kind) ?? MIDDLE;
  }
}

function smooth(t: number): number {
  const x = Math.min(1, t);
  return x * x * (3 - 2 * x);
}

/** Whether a machine's peg is on for the cell with this running number. */
function isOn(machine: DeepReadonly<Machine>, cell: number): boolean {
  return machine.pegs[Math.floor(cell / CELLS_PER_SECTION) % PEGS] ?? true;
}
