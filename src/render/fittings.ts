import { MathUtils, Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { boundsOf } from '../models/bounds.ts';
import { getModel, hasModel } from '../models/registry.ts';
import { CELL_LENGTH, FEELS, TICKS_PER_SECOND, cellCount, outcomeAt, pegAt, slotAt } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState, Strip } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { FEELER } from '../techart/animations/feeler.animation.ts';
import { startOf } from '../techart/animations/mallet.animation.ts';
import { PLOUGH, heightOf } from '../techart/animations/plough.animation.ts';
import { FITTED, TAKEN_OFF, backwards, hangs, hookHangs, pulledOver, swings, takesIt } from '../techart/fitting-moment.ts';
import type { Bay } from './bays.ts';
import { FittingBatch } from './fitting-batch.ts';
import type { Headroom } from './headroom.ts';
import type { InstanceLook } from './instance-pool.ts';
import { ModelBatch } from './model-batch.ts';
import type { Moment } from './motion.ts';
import type { Route } from './route.ts';

/** What fittings have to do with the land. */
export interface Tops {
  /** What stands there ducks or gives a start as it is told here. */
  readonly headroom: Pick<Headroom, 'under' | 'start'>;
  /** How high the land on a cell reaches, with whatever stands there. In metres over the bare strip. */
  topOf(strip: DeepReadonly<Strip>, slot: number): number;
  /** The same without what stands there. */
  groundOf(strip: DeepReadonly<Strip>, slot: number): number;
}

const LONG_AGO = 1e6;
/** From here on nothing of the moment is left to see. */
const OVER = FITTED.shakes + FITTED.shaking;

/** The share of a beat after which the arm moves for the coming blow, and the seconds that it takes. */
const ARM = { at: 0.5, seconds: 0.12 };
/** Seconds in which the clock turns to another face. */
const CLOCK = 0.3;
/** Cells from the plough's blade to the roller of its machine. */
const AHEAD = (manifest.find(({ id }) => id === 'plough')!.design as { shovesAhead: number }).shovesAhead;
/** The blade falls, in metres a second each second, and comes up again some of the way. */
const FALL = { pull: 34, rebound: 0.24, still: 0.9 };
/** How hard it is drawn up. It begins and ends softly. */
const HOIST = 11;
/** Seconds that it needs to be down on the beat that brings a cell with a peg, with a tick to spare. The sound knocks on that beat. */
const EARLY = Math.sqrt(2 / FALL.pull) + 1 / TICKS_PER_SECOND;
/** Longer than this between two frames is a jump in time. */
const AT_ONCE = 0.5;
/** The roller stays up over the middle of a cell, and is down again this many cells further on. */
const OVER_CELL = { flat: 0.5, down: 1.4 };
/** Cells that count for its height, the one under it in the middle. */
const AROUND = 5;

const { lerp } = MathUtils;
const lifted = new Matrix4();
const swung = new Matrix4();
const hung = new Vector3();

/** Draws what the machines carry, from the simulation state, and the moment in which it is put on or taken off. */
export class Fittings {
  readonly #batch: FittingBatch;
  readonly #hooks: ModelBatch;
  readonly #land: Tops;
  readonly #worn = new Map<number, Worn>();
  #strips: ReadonlyState['strips'] | null = null;
  #moment: Moment = { now: 0, passed: 0 };
  #seconds = 0;

  constructor(parent: Object3D, land: Tops) {
    this.#batch = new FittingBatch(parent);
    this.#hooks = new ModelBatch(parent, 'fitting-hook', getAnimation('fitting-hook'));
    this.#land = land;
  }

  /** Call once per frame, before the machines. `seconds` is real time, so that a paused game still answers a click. */
  begin(state: ReadonlyState, moment: Moment, seconds: number): void {
    const loaded = state.strips !== this.#strips;
    this.#strips = state.strips;
    this.#moment = moment;
    this.#seconds = seconds;
    if (loaded) this.#worn.clear();
    const gone = new Set(this.#worn.keys());
    for (const machine of state.machines) {
      gone.delete(machine.id);
      const worn = this.#worn.get(machine.id);
      if (worn) worn.notice(machine, seconds);
      else this.#worn.set(machine.id, new Worn(machine));
    }
    for (const id of gone) this.#worn.delete(id);
    this.#batch.begin();
    this.#hooks.begin();
  }

  /** How the machine moves while something is put on it. Multiply it onto where the machine stands. */
  jolt(machine: number, into: Matrix4): Matrix4 {
    const since = this.#worn.get(machine)?.since ?? LONG_AGO;
    if (since >= OVER) return into.identity();
    const { up, tilt } = takesIt(since);
    return into.makeRotationZ(tilt).setPosition(0, up, 0);
  }

  /** How far the felt is over a machine's beaters, for its own animation: 1 while it wears them, or 0. */
  padding(machine: number): number {
    const worn = this.#worn.get(machine);
    if (worn?.id === 'felt') return pulledOver(worn.since);
    return worn?.before === 'felt' ? pulledOver(backwards(worn.sinceTaken)) : 0;
  }

  /** Draws what a machine carries. `at` is where it stands on this frame, and `input` its own, which this makes that of the fitting. `row` counts strips, `casts` is false where the sun does not reach, and `route` is where a scene has laid the strip. */
  add(machine: DeepReadonly<Machine>, row: number, strip: DeepReadonly<Strip>, bay: Bay, strikeAt: number, at: Matrix4, input: AnimationInput, look: Readonly<InstanceLook>, casts: boolean, route: Route | null = null): void {
    const worn = this.#worn.get(machine.id);
    if (!worn) return;
    if (worn.id !== null) {
      worn.move(machine, strip, bay.place, input, strikeAt, this.#moment, this.#land, this.#seconds);
      if (worn.id === 'feeler') this.#land.headroom.under(row, strip, bay, FEELER.x, FEELER.highest, route);
      if (worn.id === 'plough') this.#land.headroom.under(row, strip, bay, lerp(PLOUGH.below.up, PLOUGH.below.down, input.found), heightOf(input), route);
      if (worn.id === 'mallet') this.#startle(row, strip, bay, strikeAt, input, route);
      this.#draw(worn.id, bay, at, worn.since, input, look, casts);
    }
    if (worn.before !== null) {
      this.#draw(worn.before, bay, at, backwards(worn.sinceTaken), input, look, casts);
    }
  }

  end(): void {
    this.#batch.end();
    this.#hooks.end();
  }

  /** The mallet has just landed, and what the machine has set jumps. */
  #startle(row: number, strip: DeepReadonly<Strip>, bay: Bay, strikeAt: number, input: AnimationInput, route: Route | null): void {
    const height = startOf(input);
    if (height === 0) return;
    // How many steps of the strip ago the blow was. Its cell has been under the tool then.
    const cells = strip.steps - Math.round(input.travel - input.cellsSinceStrike - strikeAt);
    this.#land.headroom.start(row, strip, bay, slotAt(strip, bay.place + cells), input.cellsSinceStrike, height, route);
  }

  #draw(id: string, bay: Bay, at: Matrix4, since: number, input: AnimationInput, look: Readonly<InstanceLook>, casts: boolean): void {
    if (!hasModel(id)) return;
    input.sinceFitted = since;
    if (since >= OVER) {
      this.#batch.add(id, at, input, look, casts);
      return;
    }
    // Everything hangs from the hook straight down, also where the machine is upside down.
    const eye = eyeOf(id, bay.hanging);
    hung.copy(eye).applyMatrix4(at);
    swung.makeTranslation(hung.x, hung.y, hung.z)
      .multiply(lifted.makeRotationZ(swings(since)))
      .multiply(lifted.makeTranslation(-hung.x, -hung.y, -hung.z));
    this.#batch.add(id, lifted.makeTranslation(0, hangs(since), 0).multiply(swung).multiply(at), input, look, casts);
    if (since < 1.1) this.#hooks.add(lifted.makeTranslation(hung.x, hung.y + hookHangs(since), hung.z), input, look, casts);
  }
}

/** What one machine carries, and everything about it that does not follow from the state alone. */
class Worn {
  id: string | null;
  /** Seconds since it was put on. */
  since = LONG_AGO;
  /** What it carried before, until that is out of sight. */
  before: string | null = null;
  sinceTaken = LONG_AGO;
  #seeks: number;
  /** Whether the coming blow may land, found out while the cell has not been worked on yet. */
  #may = 0;
  /** Where the arm is, and where it is going. */
  #wanted = 0;
  #found = NaN;
  /** How fast the blade is on its way down. */
  #falls = 0;
  /** The last blow before it was bolted on, which it has no part in. Counted in cells of travel. */
  #before = NaN;
  /** The tops of the cells around the roller, the step at which the first of them is under the tool, and where that was. */
  readonly #tops = new Float32Array(AROUND);
  #first = NaN;
  #place = NaN;

  constructor(machine: DeepReadonly<Machine>) {
    this.id = machine.fitting;
    this.#seeks = FEELS.indexOf(machine.feels);
  }

  notice({ fitting }: DeepReadonly<Machine>, seconds: number): void {
    this.since += seconds;
    this.sinceTaken += seconds;
    if (this.sinceTaken >= TAKEN_OFF.gone) this.before = null;
    if (fitting === this.id) return;
    this.before = this.id;
    this.sinceTaken = 0;
    this.id = fitting;
    this.since = 0;
  }

  /** Completes the machine's input with what its fitting shows. */
  move(machine: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number, input: AnimationInput, strikeAt: number, { passed }: Moment, tops: Tops, seconds: number): void {
    const time = passed / TICKS_PER_SECOND;
    const struck = Math.round(input.travel - input.cellsSinceStrike - strikeAt);
    if (this.since < FITTED.shakes) this.#before = struck;
    // The mittens are on the beaters from the first moment, so they take part in everything.
    if (struck === this.#before && machine.fitting !== 'felt') input.sinceStrike = input.cellsSinceStrike = LONG_AGO;
    if (machine.fitting === 'feeler') {
      // The coming blow, and how many steps the strip has to make until then.
      const steps = Math.floor(input.travel - strikeAt) + 1 - strip.steps;
      if (steps > 0) {
        const outcome = outcomeAt(strip, machine, place - steps, 1);
        this.#may = outcome === 'held' || outcome === 'off' ? 0 : 1;
        // The first time, it is where it belongs.
        if (Number.isNaN(this.#found)) this.#found = this.#wanted = this.#may;
      }
      if (input.speed === 0 || input.beat >= ARM.at) this.#wanted = this.#may;
      this.#found += clamp(this.#wanted - this.#found, time / ARM.seconds);
      const way = FEELS.indexOf(machine.feels) - this.#seeks;
      // The shorter way round.
      this.#seeks += clamp(way - Math.round(way / FEELS.length) * FEELS.length, (FEELS.length / 2) * (seconds / CLOCK));
      input.under = this.#under(strip, place, input.travel, FEELER.x, (slot) => tops.topOf(strip, slot));
    } else if (machine.fitting === 'plough') {
      this.#wanted = shoves(machine, strip, place, input) ? 1 : 0;
      if (Number.isNaN(this.#found) || time > AT_ONCE) [this.#found, this.#falls] = [this.#wanted, 0];
      this.#swing(time);
      input.under = this.#under(strip, place, input.travel, PLOUGH.below.up, (slot) => tops.groundOf(strip, slot));
    }
    input.found = this.#found || 0;
    input.seeks = this.#seeks;
  }

  /** Moves the blade on: it drops and bounces, or is drawn up. In short steps, so that it does the same at any frame rate. */
  #swing(time: number): void {
    for (let left = time; left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      if (this.#wanted === 0) this.#falls -= (HOIST ** 2 * this.#found + 2 * HOIST * this.#falls) * step;
      else this.#falls += FALL.pull * step;
      this.#found += this.#falls * step;
      if (this.#found < 1) continue;
      this.#found = 1;
      this.#falls = this.#falls > FALL.still ? -this.#falls * FALL.rebound : 0;
    }
  }

  /** How high something at `x` has to be that rides on the land, going up and down smoothly between one cell and the next. */
  #under(strip: DeepReadonly<Strip>, place: number, travel: number, x: number, top: (slot: number) => number): number {
    // Counted in steps like `travel`. A whole number is the middle of a cell, but of the one under it.
    const at = travel - x / CELL_LENGTH;
    const first = Math.round(at) - (AROUND - 1) / 2;
    if (first !== this.#first || place !== this.#place) {
      // What has been looked at before stays as it was.
      const moved = place === this.#place && first > this.#first ? first - this.#first : AROUND;
      [this.#first, this.#place] = [first, place];
      for (let i = 0; i < AROUND; i++) this.#tops[i] = this.#tops[i + moved] ?? topAt(strip, place, first + i, top);
    }
    let height = 0;
    for (let i = 0; i < AROUND; i++) {
      const away = Math.abs(first + i - at);
      const over = 1 - smooth((away - OVER_CELL.flat) / (OVER_CELL.down - OVER_CELL.flat));
      height = Math.max(height, this.#tops[i]! * over);
    }
    return height;
  }
}

/** The top of the cell that is under the tool at this step of the strip. */
function topAt(strip: DeepReadonly<Strip>, place: number, step: number, top: (slot: number) => number): number {
  const ahead = place - (step - strip.steps);
  if (!strip.joined && (ahead < 0 || ahead >= cellCount(strip))) return 0;
  return top(slotAt(strip, ahead));
}

/** Whether the blade of a plough has to be down for the cell under it, or is on its way down for the next one with a peg. */
function shoves({ pegs }: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number, { travel, speed }: AnimationInput): boolean {
  for (let next = 0; next === 0 || strip.steps + next - travel <= EARLY * speed; next++) {
    if (pegs[pegAt(strip, place - AHEAD - next)]) return true;
  }
  return false;
}

const clamp = (way: number, most: number): number => Math.max(-most, Math.min(most, way));
const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

const eyes = new Map<string, Record<'upright' | 'hanging', Vector3>>();

/** Where the hook holds a fitting: over its middle, at whichever end is up. */
function eyeOf(id: string, hanging: boolean): Vector3 {
  let eye = eyes.get(id);
  if (!eye) {
    const { min, max } = boundsOf(getModel(id));
    const [x, z] = [(min.x + max.x) / 2, max.z - 0.25];
    eye = { upright: new Vector3(x, max.y, z), hanging: new Vector3(x, min.y, z) };
    eyes.set(id, eye);
  }
  return hanging ? eye.hanging : eye.upright;
}
