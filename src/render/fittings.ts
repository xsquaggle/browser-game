import { Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { boundsOf } from '../models/bounds.ts';
import { getModel } from '../models/registry.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, FEELS, TICKS_PER_SECOND, cellCount, outcomeAt, slotAt } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState, Strip } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { FEELER } from '../techart/animations/feeler.animation.ts';
import { startOf } from '../techart/animations/mallet.animation.ts';
import { FITTED, TAKEN_OFF, backwards, hangs, hookHangs, swings, takesIt } from '../techart/fitting-moment.ts';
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
}

const LONG_AGO = 1e6;
/** From here on nothing of the moment is left to see. */
const OVER = FITTED.shakes + FITTED.shaking;

/** Cells of work that a full flywheel holds. */
const FULL = savesUp() * CELLS_PER_SECTION;
/** Turns per second of a full flywheel. The hum has the same beat. */
const TURNS = 1.5;
/** Seconds in which the wheel follows what is saved up. */
const RUNS_UP = 0.5;

/** The share of a beat after which the arm moves for the coming blow, and the seconds that it takes. */
const ARM = { at: 0.5, seconds: 0.12 };
/** Seconds in which the clock turns to another face. */
const CLOCK = 0.3;
/** The roller stays up over the middle of a cell, and is down again this many cells further on. */
const OVER_CELL = { flat: 0.5, down: 1.4 };
/** Cells that count for its height, the one under it in the middle. */
const AROUND = 5;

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
  /** Whether the train is coming in or stands, when the wheels run down with the belt. */
  #comingIn = false;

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
    this.#comingIn = state.arrival !== 'running';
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

  /** Draws what a machine carries. `at` is where it stands on this frame, and `input` its own, which this makes that of the fitting. `row` counts strips, `casts` is false where the sun does not reach, and `route` is where a scene has laid the strip. */
  add(machine: DeepReadonly<Machine>, row: number, strip: DeepReadonly<Strip>, bay: Bay, strikeAt: number, at: Matrix4, input: AnimationInput, look: Readonly<InstanceLook>, casts: boolean, route: Route | null = null): void {
    const worn = this.#worn.get(machine.id);
    if (!worn) return;
    if (worn.id !== null) {
      worn.move(machine, strip, bay.place, input, strikeAt, this.#moment, this.#land, this.#seconds, this.#comingIn);
      if (worn.id === 'feeler') this.#land.headroom.under(row, strip, bay, FEELER.x, FEELER.highest, route);
      if (worn.id === 'mallet') this.#startle(row, strip, bay, strikeAt, input, route);
      this.#draw(worn.id, machine.kind, bay, at, worn.since, input, look, casts);
    }
    if (worn.before !== null) {
      this.#draw(worn.before, machine.kind, bay, at, backwards(worn.sinceTaken), input, look, casts);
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

  #draw(id: string, kind: string, bay: Bay, at: Matrix4, since: number, input: AnimationInput, look: Readonly<InstanceLook>, casts: boolean): void {
    input.sinceFitted = since;
    if (since >= OVER) {
      this.#batch.add(id, kind, at, input, look, casts);
      return;
    }
    // Everything hangs from the hook straight down, also where the machine is upside down.
    const eye = eyeOf(id, bay.hanging);
    hung.copy(eye).applyMatrix4(at);
    swung.makeTranslation(hung.x, hung.y, hung.z)
      .multiply(lifted.makeRotationZ(swings(since)))
      .multiply(lifted.makeTranslation(-hung.x, -hung.y, -hung.z));
    this.#batch.add(id, kind, lifted.makeTranslation(0, hangs(since), 0).multiply(swung).multiply(at), input, look, casts);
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
  #stored: number;
  #spun = 0;
  /** How fast the belt ran before the train began to come in. */
  #cruise = 0;
  #seeks: number;
  /** Whether the coming blow may land, found out while the cell has not been worked on yet. */
  #may = 0;
  /** Where the arm is, and where it is going. */
  #wanted = 0;
  #found = NaN;
  /** The last blow before it was bolted on, which it has no part in. Counted in cells of travel. */
  #before = NaN;
  /** The tops of the cells around the roller, the step at which the first of them is under the tool, and where that was. */
  readonly #tops = new Float32Array(AROUND);
  #first = NaN;
  #place = NaN;

  constructor(machine: DeepReadonly<Machine>) {
    this.id = machine.fitting;
    this.#stored = storedIn(machine);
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
  move(machine: DeepReadonly<Machine>, strip: DeepReadonly<Strip>, place: number, input: AnimationInput, strikeAt: number, { passed }: Moment, tops: Tops, seconds: number, comingIn: boolean): void {
    const time = passed / TICKS_PER_SECOND;
    const struck = Math.round(input.travel - input.cellsSinceStrike - strikeAt);
    if (this.since < FITTED.shakes) this.#before = struck;
    if (struck === this.#before) input.sinceStrike = input.cellsSinceStrike = LONG_AGO;
    // The coming blow, and how many steps the strip has to make until then.
    const steps = Math.floor(input.travel - strikeAt) + 1 - strip.steps;
    switch (machine.fitting) {
      case 'flywheel':
        this.#stored += (storedIn(machine) - this.#stored) * (1 - Math.exp(-time / RUNS_UP));
        if (!comingIn) this.#cruise = input.speed;
        this.#spun += this.#stored * TURNS * Math.PI * 2 * time * (comingIn ? Math.min(1, input.speed / Math.max(this.#cruise, 1)) : 1);
        this.#spun %= Math.PI * 2;
        break;
      case 'feeler': {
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
        input.under = this.#under(strip, place, input.travel, tops);
        break;
      }
    }
    input.stored = this.#stored;
    input.spun = this.#spun;
    input.found = this.#found || 0;
    input.seeks = this.#seeks;
  }

  /** How high the roller has to be, going up and down smoothly between one cell and the next. */
  #under(strip: DeepReadonly<Strip>, place: number, travel: number, tops: Tops): number {
    // Counted in steps like `travel`. A whole number is the middle of a cell, but of the one under the roller.
    const at = travel - FEELER.x / CELL_LENGTH;
    const first = Math.round(at) - (AROUND - 1) / 2;
    if (first !== this.#first || place !== this.#place) {
      // What has been looked at before stays as it was.
      const moved = place === this.#place && first > this.#first ? first - this.#first : AROUND;
      [this.#first, this.#place] = [first, place];
      for (let i = 0; i < AROUND; i++) this.#tops[i] = this.#tops[i + moved] ?? topAt(strip, place, first + i, tops);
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
function topAt(strip: DeepReadonly<Strip>, place: number, step: number, tops: Tops): number {
  const ahead = place - (step - strip.steps);
  if (!strip.joined && (ahead < 0 || ahead >= cellCount(strip))) return 0;
  return tops.topOf(strip, slotAt(strip, ahead));
}

const storedIn = ({ charge }: DeepReadonly<Machine>): number => Math.min(1, charge / FULL);
const clamp = (way: number, most: number): number => Math.max(-most, Math.min(most, way));
const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

function savesUp(): number {
  const { design } = manifest.find(({ id }) => id === 'flywheel') ?? {};
  return design && 'savesUpSections' in design ? Number(design['savesUpSections']) : 1;
}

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
