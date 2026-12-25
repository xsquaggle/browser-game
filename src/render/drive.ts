/**
 * What the locomotive drives: shafts, gears, the governor, a line shaft in front of every run, and the steam organ that
 * makes the steam. Nothing here has a will of its own. All of it follows the travel of the main strip.
 */
import { Matrix4 } from 'three';
import type { Object3D } from 'three';
import { LAY, GOVERNOR, LINE } from '../models/parts/drive-measures.ts';
import { ORGAN } from '../models/parts/organ-measures.ts';
import { BAY } from '../models/measures.ts';
import { TICKS_PER_SECOND, mainStrip, steam } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState } from '../sim/index.ts';
import { getAnimation, hasAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { TEETH, TURNS, governorLift, governorRatio } from '../techart/gearing.ts';
import { baysOf } from './bays.ts';
import type { Bay } from './bays.ts';
import { ModelBatch } from './model-batch.ts';
import { idleInput, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import type { Staging } from './staging.ts';
import type { Works } from './works.ts';

/** Cells from the moment that a shaft lets go of one ring of pegs until the other has it. */
const CHANGE = 2;
const SECTION = 8;
/** Seconds in which the needle of the steam gauge follows, in which a new boiler lands, and in which the governor is lifted. */
const FOLLOW = 0.3;
const LANDING = 0.9;
const LIFTING = 0.7;
/** From how much of its steam on the organ gets restless. */
const RESTLESS = 0.8;

/** The runs that have a line shaft. */
const RUNS: ReadonlySet<string> = new Set(['stage', 'ceiling', 'floor', 'return']);

/** A run with its line shaft. */
interface Line {
  /** From the start of the run in the way of the strip. */
  at: Matrix4;
  bays: readonly Bay[];
  length: number;
  fast: boolean;
  /** The travel at which it last changed, or null. */
  changedAt: number | null;
  /** What it has turned, in cells of a slow shaft, and where the sliding gear is: 0 slow, 1 fast. */
  turned: number;
  slid: number;
}

const matrix = new Matrix4();
const turn = new Matrix4();
const input: AnimationInput = idleInput();
const look = { glow: 1, snow: 0, highlight: 0, seed: 0.5 };
const smooth = (t: number) => t * t * (3 - 2 * t);
const at = (x: number, y: number, z: number) => matrix.makeTranslation(x, y, z);

/** The bevel gear on the line shaft looks along it, and the one on the upright looks down. */
const foot = new Matrix4().makeTranslation(LINE.foot.x - BAY / 2, LINE.y, LINE.z);
const ON_SHAFT = foot.clone().multiply(turn.makeRotationY(Math.PI / 2));
const ON_UPRIGHT = foot.clone().multiply(turn.makeRotationX(Math.PI / 2)).multiply(turn.makeRotationZ(Math.PI / TEETH.bevel));

export class Drive {
  readonly #parent: Object3D;
  readonly #batches = new Map<string, ModelBatch>();
  readonly #lines = new Map<string, Line>();
  /** What the upright at each machine's foot is behind the shaft, in cells, and where it was held. */
  readonly #feet = new Map<number, { behind: number; held: number; on: boolean }>();
  #strips: ReadonlyState['strips'] | null = null;
  #path: object | null = null;
  #used = 0;
  #rise = 0;
  #pipes: number[] = [];
  #hidden: ReadonlySet<string> | undefined;
  #outside = false;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** Call it before the machines, whose feet want to know how far the shafts have turned. */
  begin(state: ReadonlyState, { stage }: Works, alpha: number, { now }: Moment, seconds: number, { turned = 0, hidden, outside = false }: Staging): void {
    for (const batch of this.#batches.values()) batch.begin();
    this.#hidden = hidden;
    this.#outside = outside;
    const main = mainStrip(state);
    const loaded = state.strips !== this.#strips;
    this.#strips = state.strips;
    if (loaded || main.path !== this.#path) this.#layOut(state, stage.train);
    this.#path = main.path;
    if (loaded) this.#feet.clear();

    const travel = travelOf(main, alpha) + turned;
    const speed = main.speed;
    input.time = now / TICKS_PER_SECOND;
    input.speed = speed;
    input.phase = 0;

    this.#add('main-drive', at(stage.from, stage.y, 0), travel);
    this.#governor(state, stage, travel, speed, loaded, seconds);
    this.#organ(state, stage, travel, speed, loaded, seconds);
    for (const [run, line] of this.#lines) this.#line(state, run, line, travel, loaded);
  }

  /** Two bevel gears and an upright at the foot of a machine. While the machine rests, the upright does too. */
  machine({ id, run }: DeepReadonly<Machine>, bay: Bay, working: number): void {
    const line = this.#lines.get(run);
    if (!line || !line.bays.includes(bay)) return;
    let foot = this.#feet.get(id);
    if (!foot) this.#feet.set(id, (foot = { behind: 0, held: line.turned, on: true }));
    const on = working > 0.5;
    if (!on) {
      if (foot.on) foot.held = line.turned - foot.behind;
      foot.behind = line.turned - foot.held;
    } else if (!foot.on) {
      // The nearest place at which its teeth fit again.
      const tooth = SECTION / TEETH.bevel;
      foot.behind = Math.round(foot.behind / tooth) * tooth;
    }
    foot.on = on;
    this.#add('machine-foot', matrix.multiplyMatrices(bay.matrix, ON_SHAFT), line.turned);
    this.#add('machine-foot', matrix.multiplyMatrices(bay.matrix, ON_UPRIGHT), foot.behind - line.turned);
  }

  end(state: ReadonlyState): void {
    for (const batch of this.#batches.values()) batch.end();
    if (this.#feet.size > state.machines.length) {
      const alive = new Set(state.machines.map(({ id }) => id));
      for (const id of this.#feet.keys()) if (!alive.has(id)) this.#feet.delete(id);
    }
  }

  #add(model: string, where: Matrix4, travel: number, amount = 0): void {
    if (this.#outside || this.#hidden?.has(model)) return;
    let batch = this.#batches.get(model);
    if (!batch) {
      batch = new ModelBatch(this.#parent, model, hasAnimation(model) ? getAnimation(model) : null);
      batch.begin();
      this.#batches.set(model, batch);
    }
    input.travel = travel;
    input.amount = amount;
    batch.add(where, input, look, false);
  }

  #layOut(state: ReadonlyState, train: number): void {
    const runs = new Map<string, Bay[]>();
    for (const bay of baysOf(mainStrip(state))) {
      // Beside the train there is no room, and no machine.
      if (!RUNS.has(bay.run) || (bay.run === 'stage' && bay.matrix.elements[12]! > train)) continue;
      const list = runs.get(bay.run);
      if (list) list.push(bay);
      else runs.set(bay.run, [bay]);
    }
    this.#lines.clear();
    for (const [run, bays] of runs) {
      const first = bays.reduce((a, b) => (b.place < a.place ? b : a));
      this.#lines.set(run, {
        at: first.matrix.clone().multiply(turn.makeTranslation(-BAY / 2, 0, 0)),
        bays, length: bays.length * BAY, fast: false, changedAt: null, turned: 0, slid: 0,
      });
    }
  }

  #line(state: ReadonlyState, run: string, line: Line, travel: number, loaded: boolean): void {
    const fast = isFast(state, run);
    // A section begins at every bay at the same moment, and then every shaft stands as it stood at first.
    const place = line.bays[0]!.place;
    const since = travel - place;
    if (loaded) line.changedAt = null;
    else if (fast !== line.fast) line.changedAt = Math.round(since / SECTION) * SECTION;
    line.fast = fast;
    const gone = line.changedAt === null ? Infinity : since - line.changedAt;
    if (gone >= 0 && gone < CHANGE) {
      // It lets go at one speed and is caught at the other, on the way to where the pegs will have come.
      const t = gone / CHANGE;
      const [from, to] = fast ? [1, 2] : [2, 1];
      const coasted = CHANGE * ((t ** 3 - 2 * t ** 2 + t) * from + (3 - 2 * t) * t ** 2 * to + (t ** 3 - t ** 2) * to);
      line.turned = line.changedAt! * from + coasted;
      line.slid = fast ? smooth(t) : 1 - smooth(t);
    } else {
      line.turned = since * (fast ? 2 : 1);
      line.slid = fast ? 1 : 0;
    }
    input.charge = line.turned;
    const { x } = LINE.drum;
    this.#add('run-drum', matrix.copy(line.at).multiply(turn.makeTranslation(x, LINE.y, 0)), since, line.slid);
    for (let along = 0; along < line.length; along += LINE.length) {
      this.#add('line-shaft', matrix.copy(line.at).multiply(turn.makeTranslation(along, LINE.y, LINE.z)), line.turned);
    }
    for (let along = 0; along < line.length; along += BAY) {
      this.#add('shaft-hanger', matrix.copy(line.at).multiply(turn.makeTranslation(along, 0, 0)), 0);
    }
  }

  #governor(state: ReadonlyState, stage: Works['stage'], travel: number, speed: number, loaded: boolean, seconds: number): void {
    const gearing = Math.min(TEETH.governor.length - 1, state.levels.gearing);
    const goal = GOVERNOR.rise(gearing);
    this.#rise = loaded ? goal : ease(this.#rise, goal, seconds, LIFTING);
    const ratio = governorRatio(gearing);
    const lift = governorLift(speed * TURNS.cross * ratio);
    const where = () => at(stage.from + GOVERNOR.x, stage.y + LAY.y + this.#rise, LAY.z);
    // The gear on the shaft is the first of its wheels, looking the other way.
    this.#add(`governor-wheel-${TEETH.change}`, at(stage.from + GOVERNOR.x, stage.y + LAY.y, LAY.z), -travel);
    this.#add(`governor-wheel-${TEETH.governor[gearing]}`, where(), travel * ratio);
    this.#add('governor', where(), travel * ratio);
    for (const phase of [0, 0.5]) {
      input.phase = phase;
      this.#add('governor-arm', where(), travel * ratio, lift);
    }
    input.phase = 0;
  }

  #organ(state: ReadonlyState, stage: Works['stage'], travel: number, speed: number, loaded: boolean, seconds: number): void {
    const { used, available } = steam(state);
    const share = Math.min(1, used / Math.max(1, available));
    this.#used = loaded ? share : ease(this.#used, share, seconds, FOLLOW);
    const { x, y, z } = ORGAN.at;
    this.#add('organ', at(stage.from + x, stage.y + y, z), travel, this.#used);

    const count = Math.min(ORGAN.pipes.length, state.levels.boiler + 1);
    if (loaded) this.#pipes = Array.from({ length: count }, () => Infinity);
    while (this.#pipes.length < count) this.#pipes.push(0);
    this.#pipes.length = count;
    const lid = lidAt(travel, speed, count);
    for (const [i, standing] of this.#pipes.entries()) {
      this.#pipes[i] = standing + seconds;
      const { x: aside, top } = ORGAN.pipes[i]!;
      const drop = 12 * (1 - Math.min(1, standing / LANDING)) ** 2;
      const open = this.#used > RESTLESS && lid.pipe === i ? lid.open : 0;
      this.#add('organ-pipe', at(stage.from + x + aside, stage.y + y + top + drop, z + ORGAN.pipe.z), travel, open);
    }
  }
}

/** The rules for fast shafts are on their way to main. Until then every shaft turns slowly. */
function isFast(state: ReadonlyState, run: string): boolean {
  const { shafts } = state as { shafts?: Record<string, { fast: boolean }> };
  return shafts?.[run]?.fast ?? false;
}

const ease = (from: number, to: number, seconds: number, over: number) => from + (to - from) * (1 - Math.exp((-3 * seconds) / over));

/** The order in which the lids hop when there is no tune to follow, by pipe. */
const FINGERS = [0, 2, 4, 1, 3, 5, 2, 0, 5, 3, 1, 4];
/** Cells from one hop to the next, and how many seconds a lid is up. */
const HOP = 2;
const UP = 0.26;

function lidAt(travel: number, speed: number, pipes: number): { pipe: number; open: number } {
  if (speed <= 0) return { pipe: -1, open: 0 };
  const beat = Math.floor(travel / HOP);
  const seconds = (travel - beat * HOP) / speed;
  const finger = FINGERS[((beat % FINGERS.length) + FINGERS.length) % FINGERS.length]!;
  return { pipe: finger % pipes, open: seconds < UP ? Math.sin((seconds / UP) * Math.PI) : 0 };
}
