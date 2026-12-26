/**
 * What the locomotive drives: shafts, gears, the governor, a line shaft in front of every run, and the steam organ that
 * makes the steam. Nothing here has a will of its own. All of it follows the travel of the main strip.
 */
import { Euler, Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { AXLES, FLYWHEEL, GOVERNOR, LINE } from '../models/parts/drive-measures.ts';
import { ORGAN } from '../models/parts/organ-measures.ts';
import { BAY } from '../models/measures.ts';
import { CELLS_PER_SECTION, SHAFT_RUNS, TICKS_PER_SECOND, mainStrip, steam } from '../sim/index.ts';
import type { DeepReadonly, Machine, ReadonlyState, ShaftRun } from '../sim/index.ts';
import { getAnimation, hasAnimation } from '../techart/animation.ts';
import type { AnimationInput, PartPose } from '../techart/animation.ts';
import { TEETH, TURNS, governorLift, governorRatio, lineAt, sectionAt, turned as turnedBy } from '../techart/gearing.ts';
import { baysOf } from './bays.ts';
import type { Bay } from './bays.ts';
import { ModelBatch } from './model-batch.ts';
import { idleInput, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import type { Staging } from './staging.ts';
import type { Works } from './works.ts';

/** Seconds in which the needle of the steam gauge follows, in which a new boiler lands, and in which the governor is lifted. */
const FOLLOW = 0.3;
const LANDING = 0.9;
/** From how high it comes, and when, after it has landed, its lid lifts for how long: it says its note. */
const FALL = 11;
const SPEAKS = { from: 0.25, for: 1 } as const;
const LIFTING = 0.7;
/** From how much of its steam on the organ gets restless. */
const RESTLESS = 0.8;

/** Whether a run has a line shaft. */
const isShaftRun = (run: string): run is ShaftRun => (SHAFT_RUNS as readonly string[]).includes(run);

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
  ring: number;
}

/**
 * So many metres past the end of the return run is its flywheel, because in front of the last bays the night carriage needs the
 * room. It just fits between that and the splicer, which stands behind its other side.
 */
const PAST_THE_END = 0.34;

/** What the return run rests on. It lies on the floor of the cellar until the splice, and its shaft comes up with it. */
const FRAME = 'return-frame';
const pose: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };

/** How high that frame is lifted. Its own animation knows. */
function raised(amount: number): number {
  const frame = hasAnimation(FRAME) ? getAnimation(FRAME)['frame'] : undefined;
  if (!frame) return 0;
  input.amount = amount;
  frame(pose, input);
  return pose.position.y;
}

const matrix = new Matrix4();
const turn = new Matrix4();
const input: AnimationInput = idleInput();
const look = { glow: 1, snow: 0, highlight: 0, seed: 0.5 };
const at = (x: number, y: number, z: number) => matrix.makeTranslation(x, y, z);

/** The bevel gear on the line shaft looks along it, and the one on the upright looks down. */
const foot = new Matrix4().makeTranslation(LINE.foot.x - BAY / 2, LINE.y, LINE.z);
const FACING_ALONG = new Matrix4().makeRotationY(Math.PI / 2);
const ON_SHAFT = foot.clone().multiply(turn.makeRotationY(Math.PI / 2));
const ON_UPRIGHT = foot.clone().multiply(turn.makeRotationX(Math.PI / 2)).multiply(turn.makeRotationZ(Math.PI / TEETH.bevel));
/** The two gears at a machine's foot, from the middle of its bay, and which way each turns. */
export const MACHINE_FEET = [[ON_SHAFT, 1], [ON_UPRIGHT, -1]] as const;

/** A note of the melody: its height, 0 to 1, and how long ago it sounded. Null while there is none. */
export type Note = { height: number; secondsAgo: number } | null;

export class Drive {
  /** What the organ's lids play along to. */
  note: Note = null;
  readonly #parent: Object3D;
  readonly #batches = new Map<string, ModelBatch>();
  readonly #lines = new Map<ShaftRun, Line>();
  /** What the upright at each machine's foot is behind the shaft, in cells, and where it was held. */
  readonly #feet = new Map<number, { behind: number; held: number; on: boolean }>();
  #strips: ReadonlyState['strips'] | null = null;
  #path: object | null = null;
  #used = 0;
  #rise = 0;
  #pipes: number[] = [];
  #hidden: ReadonlySet<string> | undefined;
  #outside = false;
  #cleared = false;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** Call it before the machines, whose feet want to know how far the shafts have turned. */
  begin(state: ReadonlyState, { stage }: Works, alpha: number, { now }: Moment, seconds: number, { turned = 0, hidden, outside = false, cleared = false, amounts }: Staging): void {
    for (const batch of this.#batches.values()) batch.begin();
    this.#hidden = hidden;
    this.#outside = outside;
    this.#cleared = cleared;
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

    this.#governor(state, stage, travel, speed, loaded, seconds);
    this.#organ(state, stage, travel, speed, loaded, seconds);
    this.#add('main-drive', at(stage.from, stage.y, 0), travel, this.#used);
    const lying = raised(amounts?.[FRAME] ?? 1) - raised(1);
    for (const [run, line] of this.#lines) {
      if (this.#isThere(run)) this.#line(state, run, line, travel, loaded, run === 'return' ? lying : 0);
    }
  }

  /** Two bevel gears and an upright at the foot of a machine. While the machine rests, the upright does too. */
  machine({ id, run }: DeepReadonly<Machine>, bay: Bay, working: number): void {
    const line = isShaftRun(run) && this.#isThere(run) ? this.#lines.get(run) : undefined;
    if (!line || !line.bays.includes(bay)) return;
    let foot = this.#feet.get(id);
    if (!foot) this.#feet.set(id, (foot = { behind: 0, held: line.turned, on: true }));
    const on = working > 0.5;
    if (!on) {
      if (foot.on) foot.held = line.turned - foot.behind;
      foot.behind = line.turned - foot.held;
    } else if (!foot.on) {
      // The nearest place at which its teeth fit again.
      const tooth = CELLS_PER_SECTION / TEETH.bevel;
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

  /** The train needs the room in front of the stage when it leaves. */
  #isThere(run: ShaftRun): boolean {
    return !(this.#cleared && run === 'stage');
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

  /** A place on a run, from its start. The run may still be lifted to where it belongs. */
  #on(line: Line, lift: number, x: number, y: number, z: number): Matrix4 {
    matrix.copy(line.at).multiply(turn.makeTranslation(x, y, z));
    matrix.elements[13]! += lift;
    return matrix;
  }

  #layOut(state: ReadonlyState, train: number): void {
    const runs = new Map<ShaftRun, Bay[]>();
    for (const bay of baysOf(mainStrip(state))) {
      // Beside the train there is no room, and no machine.
      if (!isShaftRun(bay.run) || (bay.run === 'stage' && bay.matrix.elements[12]! > train)) continue;
      const list = runs.get(bay.run);
      if (list) list.push(bay);
      else runs.set(bay.run, [bay]);
    }
    this.#lines.clear();
    for (const [run, bays] of runs) {
      const first = bays.reduce((a, b) => (b.place < a.place ? b : a));
      this.#lines.set(run, {
        at: first.matrix.clone().multiply(turn.makeTranslation(-BAY / 2, 0, 0)),
        bays, length: bays.length * BAY, fast: false, changedAt: null, turned: 0, ring: 0,
      });
    }
  }

  #line(state: ReadonlyState, run: ShaftRun, line: Line, travel: number, loaded: boolean, lift: number): void {
    const { fast } = state.shafts[run];
    // A section begins at every bay at the same moment.
    const place = line.bays[0]!.place;
    const since = travel - place;
    if (loaded) line.changedAt = null;
    else if (fast !== line.fast) line.changedAt = sectionAt(since);
    line.fast = fast;
    lineAt(since, fast, line.changedAt, line);
    input.charge = line.turned;
    const { x } = LINE.drum;
    this.#add('run-drum', this.#on(line, lift, x, LINE.y, 0), since, line.ring);
    for (let along = 0; along < line.length; along += LINE.length) {
      this.#add('line-shaft', this.#on(line, lift, along, LINE.y, LINE.z), line.turned);
    }
    for (let along = 0; along < line.length; along += BAY) {
      this.#add('shaft-hanger', this.#on(line, lift, along, 0, 0), 0);
    }
    this.#flywheel(run, line, lift);
  }

  /** At the far end, where the whole hall can see whether the shaft is fast. */
  #flywheel(run: ShaftRun, line: Line, lift: number): void {
    const x = line.length + (run === 'return' ? PAST_THE_END : -FLYWHEEL.end);
    const more = x - line.length;
    if (more > 0) this.#add('line-shaft', this.#on(line, lift, line.length, LINE.y, LINE.z).multiply(turn.makeScale(more / LINE.length, 1, 1)), line.turned);
    this.#add('shaft-hanger', this.#on(line, lift, x - 0.8, 0, 0), 0);
    this.#add('machine-foot', this.#on(line, lift, x, LINE.y, LINE.z).multiply(FACING_ALONG), line.turned);
    this.#add('run-flywheel', this.#on(line, lift, x, LINE.y, LINE.z), line.turned);
    for (let i = 0; i < FLYWHEEL.spokes; i++) {
      const angle = turnedBy(line.turned, TURNS.line) + (i / FLYWHEEL.spokes) * Math.PI * 2;
      this.#add('flywheel-weight', this.#on(line, lift, x, LINE.y, LINE.z).multiply(turn.makeRotationZ(angle)), line.turned, line.ring);
    }
  }

  #governor(state: ReadonlyState, stage: Works['stage'], travel: number, speed: number, loaded: boolean, seconds: number): void {
    const gearing = Math.min(TEETH.gearing.length - 1, state.levels.gearing);
    const goal = GOVERNOR.rise(gearing);
    this.#rise = loaded ? goal : ease(this.#rise, goal, seconds, LIFTING);
    governorParts(gearing, this.#rise, travel, speed, (model, x, y, z, turned, lift, phase) => {
      input.phase = phase;
      this.#add(model, at(stage.from + x, stage.y + y, z), turned, lift);
    });
    input.phase = 0;
  }

  #organ(state: ReadonlyState, stage: Works['stage'], travel: number, speed: number, loaded: boolean, seconds: number): void {
    const { used, available } = steam(state);
    const share = Math.min(1, used / Math.max(1, available));
    this.#used = loaded ? share : ease(this.#used, share, seconds, FOLLOW);
    const { x, y, z } = ORGAN.at;
    const count = Math.min(ORGAN.pipes.length, state.levels.boiler + 1);
    if (loaded) this.#pipes = Array.from({ length: count }, () => Infinity);
    while (this.#pipes.length < count) this.#pipes.push(0);
    this.#pipes.length = count;
    const restless = this.#used > RESTLESS;
    const lid = speed > 0 ? this.#lid(travel, speed, count, restless) : null;
    for (const [i, standing] of this.#pipes.entries()) {
      this.#pipes[i] = standing + seconds;
      const { x: aside, top } = ORGAN.pipes[i]!;
      const open = Math.max(speaking(standing - LANDING), lid?.pipe === i ? lid.open : 0);
      this.#add('organ-pipe', at(stage.from + x + aside, stage.y + y + top + falling(standing), z + ORGAN.pipe.z), travel, open);
    }
  }

  /** The lid that is up. The organ plays the melody under its breath, and out loud once steam gets short. */
  #lid(travel: number, speed: number, pipes: number, restless: boolean): { pipe: number; open: number } | null {
    if (this.note) {
      const { height, secondsAgo } = this.note;
      return { pipe: Math.min(pipes - 1, Math.floor(height * pipes)), open: hop(secondsAgo) * (restless ? 1 : MURMUR) };
    }
    if (!restless) return null;
    const beat = Math.floor(travel / HOP);
    const finger = FINGERS[((beat % FINGERS.length) + FINGERS.length) % FINGERS.length]!;
    return { pipe: finger % pipes, open: hop((travel - beat * HOP) / speed) };
  }
}

/**
 * Everything that the governor is made of after so many steps of gearing, seen from the stage's left end. `rise` is how high
 * it stands over the cross shaft, which has turned by `travel`. The model room puts it together with this too.
 */
export function governorParts(
  gearing: number, rise: number, travel: number, speed: number,
  add: (model: string, x: number, y: number, z: number, travel: number, lift: number, phase: number) => void,
): void {
  const ratio = governorRatio(gearing);
  const lift = governorLift(speed * TURNS.cross * ratio);
  const { x, y } = AXLES.cross;
  add(`governor-wheel-${TEETH.gearing[gearing]}`, x, y, GOVERNOR.z, travel, 0, 0);
  // Every wheel meets the gear at another place, and turns it a little so that their teeth fit.
  const turned = travel * ratio - GOVERNOR.gear(gearing).at / (Math.PI * 2) / TURNS.cross;
  for (const [model, phase] of SPINDLE) add(model, GOVERNOR.x, y + rise, GOVERNOR.spindle, turned, lift, phase);
}

/** What turns with the governor's gear. Its two arms hang on either side. */
const SPINDLE = [['governor-gear', 0], ['governor', 0], ['governor-arm', 0], ['governor-arm', 0.5]] as const;

/** How high over its place a boiler is, so many seconds after it was bought. It lands hard, and jumps a little. */
function falling(seconds: number): number {
  if (seconds < LANDING) return FALL * (1 - (seconds / LANDING) ** 2);
  const since = seconds - LANDING;
  return since > 1 ? 0 : 0.2 * Math.abs(Math.sin(since * 13)) * (1 - since) ** 3;
}

function speaking(since: number): number {
  const t = (since - SPEAKS.from) / SPEAKS.for;
  return t <= 0 || t >= 1 ? 0 : Math.min(1, t * 8, (1 - t) * 5) * (0.9 + 0.1 * Math.sin(since * 60));
}

const ease = (from: number, to: number, seconds: number, over: number) => from + (to - from) * (1 - Math.exp((-3 * seconds) / over));

/** The order in which the lids hop when there is no melody to follow, by pipe. */
const FINGERS = [0, 2, 4, 1, 3, 0, 3, 1, 4, 2];
/** Cells from one hop to the next, how many seconds a lid is up, and how far while there is steam to spare. */
const HOP = 2;
const UP = 0.26;
const MURMUR = 0.4;

const hop = (seconds: number) => (seconds < UP ? Math.sin((seconds / UP) * Math.PI) : 0);
