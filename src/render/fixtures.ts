/**
 * Everything in the works that is neither a machine nor stands on the land: the shed, the wheels,
 * the roll, the train. docs/technical.md lists what each one's origin and `amount` mean.
 *
 * Each is placed as soon as a model with its name exists, so models can arrive in any order.
 */
import { Euler, MathUtils, Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { tuning } from '../content/tuning.ts';
import { WHEEL_RADIUS } from '../models/measures.ts';
import { LOCOMOTIVE } from '../models/parts/locomotive-body.ts';
import { SPLICER } from '../models/parts/splicer-measures.ts';
import { CARRIAGE_SIZE, TILL, TRAIN, slideAt } from '../models/parts/train-parts.ts';
import { getModel, modelIds } from '../models/registry.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, TICKS_PER_SECOND, cellCount, mainStrip, rollShare, speedLimits, wheelRadius } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { getAnimation, hasAnimation } from '../techart/animation.ts';
import type { AnimationInput, PartPose } from '../techart/animation.ts';
import { SPLICE_SECONDS, WAITS, behind } from '../techart/animations/splicer.animation.ts';
import { CHAIN } from '../techart/drive.ts';
import { materialFor } from '../techart/materials.ts';
import { baysOf } from './bays.ts';
import { hasMoved, storeysOf } from './feelings.ts';
import { InstancePool } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { ModelBatch } from './model-batch.ts';
import { idleInput, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import { netFloor } from './net-loads.ts';
import type { NightPart } from './night.ts';
import type { Staging } from './staging.ts';
import { pointsOf } from './route.ts';
import { CARRIAGE, SHED } from './works.ts';
import type { Works } from './works.ts';

/** Seconds in which the wall before the Undercroft goes down. */
const OPENING = 6;
/**
 * After the splice, in seconds: the needle has finished, the girder of the return run climbs its posts with the sound
 * `rails-up` and catches, and the nets drop open with `nets`, one after the other from the left. A row is seen from across
 * the shed where one jerk is not.
 */
const FRAME_CLIMBS = 1.1;
const FRAME_CATCHES = 2.3;
const NETS_FALL = 2.4;
const NEXT_NET = 0.1;
const NET_OPENS = 1.1;
/** Seconds in which the splicer is wheeled out of its tunnel. */
const WHEELED_OUT = 4;
/** Seconds in which the crank turns into the lever, and in which a lamp or a lever follows. */
const LEVER = 1.1;
/** Seconds after the locomotive starts, in which everybody cheers. One thing after the other. */
const CHEER = 2.2;
/** Seconds in which that slides along the ledge to its post. */
const SLIDE = 1;
const FOLLOW = 0.25;

/** How far in front of the train's middle the clack wheel stands, where the player hears it. */
const CLACK_WHEEL = 1.68;

/** One copy of a fixture. */
interface Spot {
  model: string;
  /** Shows the far shape instead. */
  far?: boolean;
  at: Matrix4;
  /** Which strip it turns with. */
  strip: number;
  /** The carriage that it rides on, or null. */
  car: number | null;
  /** Which one it is in a row of nets, from the left. */
  row: number;
  /** Stands on the splicer's trolley, and is wheeled in with it. */
  wheeled: boolean;
  input: AnimationInput;
  look: InstanceLook;
}

/** What all copies of one fixture are drawn with. */
interface Shape {
  begin(): void;
  add(at: Matrix4, input: AnimationInput, look: InstanceLook, casts?: boolean): void;
  end(): void;
}

const moved = new Matrix4();

/** How much of the time between two moments is over, 0 to 1. */
const part = (now: number, from: number, to: number) => MathUtils.clamp((now - from) / (to - from), 0, 1);

const WALL = 'undercroft-wall';
/** What looks the same as a fixture at one end of its movement, in one draw call. */
const STILL: Readonly<Record<string, { at: number; model: string }>> = {
  shears: { at: 0, model: 'shears-shut' },
  splicer: { at: 1, model: 'splicer-parked' },
};

/** The building. It fills every picture, whether there is anything else in it or not. */
export const HOUSE: readonly string[] = ['shed', 'sky-cloth', 'stage-frame', WALL, 'shed-doors', 'shears'];
/** The train stands over these, or their shadows fall where the sun hardly reaches, so nobody would miss one. */
const NO_SHADOW: ReadonlySet<string> = new Set([
  'roller-bed', 'jack', 'clack-wheel', 'carriage-truck', 'carriage-saddle', 'till', 'stage-frame', 'wheel-great', 'wheel-small', 'wheel-inner',
]);
const wallInput = idleInput();
const wallPose: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };
let wallDrop = 0;

/** How far down the wall is, 0 to 1, when it is `opened` this far. Its own animation knows. */
function sunk(opened: number): number {
  const wall = hasAnimation(WALL) ? getAnimation(WALL)['wall'] : undefined;
  if (!wall || opened >= 1) return opened;
  const drop = (amount: number) => {
    wallInput.amount = amount;
    wall(wallPose, wallInput);
    return wallPose.position.y;
  };
  wallDrop ||= drop(1);
  return drop(opened) / wallDrop;
}

/** What the fixtures show, each easing after the state of the game. */
interface Progress {
  /** 1 once the Undercroft lies open. */
  opened: number;
  /** Seconds since the splice. Infinity in a loaded game. */
  spliced: number;
  /** The `amount` of the splicer. */
  splicer: number;
  /** How much of the cheering is over. */
  cheered: number;
  /** 0 while there is a crank, 1 when it has become the regulator. */
  lever: number;
  throttle: number;
  /** 1 when it has slid from the middle of the ledge to its post. */
  parked: number;
  /** The lamps in the carriage, which come on with the first movement. */
  lamps: number;
}

export class Fixtures {
  readonly #parent: Object3D;
  readonly #shapes = new Map<string, Shape>();
  readonly #progress: Progress = { opened: 0, spliced: 0, splicer: 0, cheered: 0, lever: 0, throttle: 0, parked: 0, lamps: 0 };
  /** 1 at the moment when a coin drops into the till, and then 0 again. */
  coin = 0;
  /** Seconds since the bell on the roll began to ring. */
  sinceBell = Infinity;
  /** What the night carriage is made of. It moves on its own, but its trucks are the same as those of the train. */
  night: readonly NightPart[] = [];
  #spots: Spot[] = [];
  readonly #cues: string[] = [];
  /** What the spots were worked out for. */
  #laidOut: { paths: object[]; joined: boolean; carriages: number } = { paths: [], joined: false, carriages: 0 };
  #strips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** The sounds that have come due since the last call. */
  takeCues(): string[] {
    return this.#cues.splice(0);
  }

  /**
   * `inside` is 1 while the camera is in the carriage. `seconds` is real time since the last frame.
   * `staging` is what a scene wants to look different.
   */
  sync(state: ReadonlyState, works: Works, alpha: number, { now }: Moment, inside: number, seconds: number, { amounts: staged, working, turned = 0, hidden, outside, train, newest, mountains, splice }: Staging): void {
    // A scene that moves the girder itself brings its own sounds.
    this.#advance(state, seconds, staged?.['return-frame'] === undefined);
    this.#layOut(state, works);
    const main = mainStrip(state);
    const { opened, spliced, splicer, lever, throttle, parked, lamps } = this.#progress;
    // In the scene the needle comes down long after the lever was pulled.
    const sewn = splice ? (now - (splice.met ?? now)) / TICKS_PER_SECOND : spliced;
    const left = main.roll === 0 ? 0 : (rollShare(state) * (main.roll - main.phase + main.moved * (1 - alpha))) / main.roll;
    const amounts: Readonly<Record<string, number>> = {
      roll: left,
      pit: 1 - left,
      [WALL]: opened,
      'return-frame': part(spliced, FRAME_CLIMBS, FRAME_CATCHES),
      'sky-cloth': 1 - inside,
      regulator: throttle,
      till: this.coin,
      splicer,
      ...staged,
    };

    for (const shape of this.#shapes.values()) shape.begin();
    for (const { model, far, at, strip: index, car, row, wheeled, input, look } of this.#spots) {
      if (hidden?.has(model) || (outside && car === null && model !== 'shed-doors')) continue;
      const strip = state.strips[index]!;
      input.time = now / TICKS_PER_SECOND;
      input.travel = travelOf(strip, alpha) + (car === null ? turned : 0);
      input.speed = strip.speed;
      input.amount = amounts[model] ?? (model.startsWith('net') ? part(sewn - row * NEXT_NET, NETS_FALL, NETS_FALL + NET_OPENS) : 0);
      input.working = model === 'regulator' ? (train?.lever ?? lever) : (working?.[model] ?? 1);
      if (model === 'roll') input.sinceStrike = this.sinceBell;
      // The roll stands on the yard, and goes down with it.
      if (model === 'roll') at.elements[13] = main.path.y + (works.stage.y - main.path.y) * (1 - sunk(opened));
      if (model === 'regulator') {
        const { x, y, z, size } = regulatorAt(works, MathUtils.smootherstep(train?.parked ?? parked, 0, 1));
        at.makeScale(size, size, size).setPosition(x, y, z);
      }
      look.glow = model.startsWith('carriage') ? (train?.lit ?? lamps) : 1;
      look.highlight = model === 'regulator' ? 1 : 0;
      if (train && car !== null) {
        const { x, y } = train.cars[car]!;
        // The crank and the lever do not turn with the wheels.
        if (model !== 'regulator') {
          input.travel += train.rolled / CELL_LENGTH;
          input.amount = train.loose;
        }
        moved.copy(at);
        moved.elements[12]! += x;
        moved.elements[13]! += y;
        this.#shapeOf(model, far ?? false).add(moved, input, look, train.shades);
      } else {
        // The storeys above would put the land at the player's window in the shade.
        const casts = (car === null || car === 0) && !NO_SHADOW.has(model);
        const still = STILL[model];
        const shown = still?.at === input.amount && known(still.model) ? still.model : model;
        moved.copy(at);
        if (wheeled) moved.elements[12]! -= behind(amounts['splicer']!);
        if (mountains && index === 1) moved.elements[13]! += mountains.up;
        // Saddles belong to the roof below, and wait there.
        if (newest && car === this.#laidOut.carriages - 1 && model !== 'carriage-saddle') moved.elements[13]! += newest.up;
        this.#shapeOf(shown, far ?? false).add(moved, input, look, casts);
      }
    }
    if (!outside) for (const { model, at, input, look } of this.night) this.#shapeOf(model, false).add(at, input, look, false);
    for (const shape of this.#shapes.values()) shape.end();
  }

  #advance(state: ReadonlyState, seconds: number, climbs: boolean): void {
    const main = mainStrip(state);
    const goal: Progress = {
      opened: main.path.pieces.some(({ id }) => id === 'floor') ? 1 : 0,
      spliced: main.joined ? Infinity : 0,
      splicer: main.joined ? 1 : rollShare(state) <= tuning.belt.rollWarningShares[0] ? WAITS : 0,
      cheered: state.locomotive ? 1 : 0,
      lever: state.locomotive ? 1 : 0,
      throttle: Math.min(1, state.regulator / speedLimits(state).fastest),
      parked: state.locomotive ? 1 : 0,
      lamps: hasMoved(state) ? 1 : 0,
    };
    const loaded = state.strips !== this.#strips;
    this.#strips = state.strips;
    if (loaded) Object.assign(this.#progress, goal);
    const { opened, spliced, splicer, cheered, lever, parked } = this.#progress;
    this.#progress.opened = Math.min(goal.opened, opened + seconds / OPENING);
    this.#progress.spliced = Math.min(goal.spliced, spliced + seconds);
    if (spliced < FRAME_CLIMBS && this.#progress.spliced >= FRAME_CLIMBS && climbs) this.#cues.push('rails-up');
    this.#progress.splicer = Math.min(goal.splicer, splicer + seconds * (splicer < WAITS ? WAITS / WHEELED_OUT : (1 - WAITS) / SPLICE_SECONDS));
    this.#progress.cheered = Math.min(goal.cheered, cheered + seconds / CHEER);
    if (this.#progress.cheered === 1) this.#progress.lever = Math.min(goal.lever, lever + seconds / LEVER);
    if (this.#progress.lever === 1 && parked < 1) {
      this.#progress.parked = Math.min(goal.parked, parked + seconds / SLIDE);
      if (this.#progress.parked === 1) this.#cues.push('lever');
    }
    const share = 1 - Math.exp(-seconds / FOLLOW);
    for (const key of ['throttle', 'lamps'] as const) this.#progress[key] += (goal[key] - this.#progress[key]) * share;
  }

  #layOut(state: ReadonlyState, works: Works): void {
    const carriages = storeysOf(state);
    const { joined } = mainStrip(state);
    const { paths } = this.#laidOut;
    if (carriages === this.#laidOut.carriages && joined === this.#laidOut.joined && paths.length === state.strips.length && state.strips.every(({ path }, i) => path === paths[i])) return;
    this.#laidOut = { paths: state.strips.map(({ path }) => path), joined, carriages };
    this.#spots = fixturesOf(state, works, carriages)
      .map((spot, i) => ({ strip: 0, car: null, row: 0, wheeled: false, input: { ...idleInput(), phase: (i * 0.618) % 1 }, look: { glow: 1, snow: 0, highlight: 0, seed: 0.5 }, ...spot }));
  }

  #shapeOf(id: string, far: boolean): Shape {
    const key = far ? `${id} far` : id;
    let shape = this.#shapes.get(key);
    if (!shape) {
      shape = far ? this.#farShape(id) : new ModelBatch(this.#parent, id, hasAnimation(id) ? getAnimation(id) : null);
      shape.begin();
      this.#shapes.set(key, shape);
    }
    return shape;
  }

  #farShape(id: string): Shape {
    const model = getModel(id);
    if (model.class !== 'fixture' || !model.far) throw new Error(`Fixture "${id}" has no far shape`);
    const pool = new InstancePool(this.#parent, model.far, materialFor('solid').surface, false);
    pool.name = id;
    return { begin: () => pool.begin(), add: (at, _input, look) => pool.add(at, look), end: () => pool.end() };
  }
}

/** What of the works says where the train stands. */
interface TrainPlace {
  stage: Pick<Works['stage'], 'y'>;
  carriage: { min: { x: number }; max: { x: number } };
}

type Placing = Pick<Spot, 'model' | 'at'> & Partial<Pick<Spot, 'far' | 'strip' | 'car' | 'row' | 'wheeled'>>;

let ids: ReadonlySet<string> | undefined;
const known = (model: string): boolean => (ids ??= new Set(modelIds())).has(model);

const SIZES = Object.keys(WHEEL_RADIUS) as (keyof typeof WHEEL_RADIUS)[];

const at = (x: number, y: number, z = 0) => new Matrix4().makeTranslation(x, y, z);

/** Everything that has its place in the works, at the length of the train that it has. The model room takes it from here, too. */
export function fixturesOf(state: ReadonlyState, works: Works, carriages = storeysOf(state)): Placing[] {
  return [...houseAt(works), ...framesAt(state, works), ...state.strips.flatMap(wheelsOf), ...state.strips.flatMap(netsOf), ...rollAt(state, works), ...splicerAt(state), ...trainAt(works, carriages)]
    .filter(({ model }) => known(model));
}

/** The building is modelled around the stage's left end. */
function houseAt({ stage }: Works): Placing[] {
  return HOUSE.map((model) => ({ model, at: at(stage.from, stage.y) }));
}

/** What carries the runs below the stage and the far strip. The rails of the return run lie on the cellar floor until the splice. */
function framesAt(state: ReadonlyState, { shut, stage }: Works): Placing[] {
  const frames = [...(shut ? [] : ['undercroft-frame', 'return-frame']), ...(state.strips.length > 1 ? ['mountain-frame'] : [])];
  return frames.map((model) => ({ model, at: at(stage.from, stage.y), strip: model === 'mountain-frame' ? 1 : 0 }));
}

/** A wheel wherever a strip goes round one. Its model follows from its size. */
function wheelsOf(strip: DeepReadonly<Strip>, index: number): Placing[] {
  const points = pointsOf(strip.path);
  const placings: Placing[] = [];
  let cell = 0;
  for (const piece of strip.path.pieces) {
    const { x, y, angle } = points[cell]!;
    cell += piece.sections * CELLS_PER_SECTION;
    if (piece.kind !== 'wheel') continue;
    const radius = wheelRadius(piece);
    const side = Math.sign(piece.turn);
    const axle = at(x - side * radius * Math.sin(angle), y + side * radius * Math.cos(angle), strip.path.z);
    const size = SIZES.find((name) => Math.abs(WHEEL_RADIUS[name] - radius) < 0.01);
    if (size) placings.push({ model: `wheel-${size}`, at: axle, strip: index, wheeled: piece.id === 'tail-wheel' });
    if (size === 'great' && index === 0) placings.push({ model: 'wheel-stand', at: axle });
  }
  return placings;
}

function netsOf(strip: DeepReadonly<Strip>, index: number): Placing[] {
  const model = strip.path.z === 0 ? 'net' : 'net-mountain';
  const floor = netFloor(strip);
  return baysOf(strip).filter(({ run }) => run === 'return')
    .map(({ matrix: { elements } }) => at(elements[12]!, floor, elements[14]!))
    .sort((a, b) => a.elements[12]! - b.elements[12]!)
    .map((place, row) => ({ model, at: place, row, strip: index }));
}

function rollAt(state: ReadonlyState, { stage }: Works): Placing[] {
  const main = mainStrip(state);
  if (main.joined) return [];
  const drop = pointsOf(main.path)[cellCount(main)]!;
  return [
    { model: 'roll', at: at(main.path.x, main.path.y) },
    { model: 'pit', at: at(drop.x, stage.y + SHED.cellar) },
  ];
}

/** The axle of the crank in the middle of the ledge, and on its way to where it stands as the regulator, 0 to 1. */
export function regulatorAt({ stage, carriage }: Works, parked: number): { x: number; y: number; z: number; size: number } {
  const { crank } = CARRIAGE;
  const { x, y, z, size } = slideAt(parked);
  return { x: (carriage.min.x + carriage.max.x) / 2 + x, y: stage.y + crank.y + y, z: crank.z + z, size };
}

/** The splicer, once there is an Undercroft for it, and the last wheel of the loop, which it brings along. */
function splicerAt(state: ReadonlyState): Placing[] {
  const { path } = mainStrip(state);
  const has = (piece: string) => path.pieces.some(({ id }) => id === piece);
  if (!has('floor')) return [];
  const { axle } = SPLICER;
  return [
    { model: 'splicer', at: at(path.x, path.y) },
    ...(has('tail-wheel') ? [] : [{ model: 'wheel-small', at: at(path.x + axle.x, path.y + axle.y), wheeled: true }]),
  ];
}

/**
 * One carriage stands on the rails, and every further one on the roof of the last. The locomotive is
 * coupled to the lowest. None of them touches the rails: jacks and rollers hold the train up.
 */
export function trainAt({ stage, carriage }: TrainPlace, carriages: number): Placing[] {
  const x = (carriage.min.x + carriage.max.x) / 2;
  const { foot, storey, truck, z } = CARRIAGE;
  const y = stage.y + foot;
  const hook = x - CARRIAGE_SIZE.reach;
  const engine = hook - LOCOMOTIVE.reach;
  const sleepers = y - TRAIN.lift - TRAIN.rail;
  const { along, aside } = CARRIAGE_SIZE.jacks;
  const { pin } = LOCOMOTIVE;
  return [
    { model: 'locomotive', at: at(engine, y, z), car: 0 },
    { model: 'roller-bed', at: at(engine, y, z) },
    { model: 'chain', at: at(engine + pin.x + CHAIN.reach, y + pin.y - CHAIN.rise - CHAIN.ring, z) },
    { model: 'coupling', at: at(hook, y + TRAIN.buffer, z), car: 0 },
    ...[engine + LOCOMOTIVE.truck, x - truck, x + truck].map((middle) => ({ model: 'carriage-truck', at: at(middle, y, z), car: 0 })),
    ...along.flatMap((from) => [-aside, aside].map((side) => ({ model: 'jack', at: at(x + from, sleepers, z + side) }))),
    { model: 'clack-wheel', at: at(x, sleepers, z + CLACK_WHEEL) },
    { model: 'regulator', at: new Matrix4(), car: 0 },
    { model: 'till', at: at(x + TILL.x, y + TRAIN.floor + TILL.y, z + TILL.z), car: 0 },
    ...Array.from({ length: carriages }, (_, i) => at(x, y + i * storey, z)).flatMap((place, i) => [
      { model: 'carriage', at: place, car: i },
      { model: 'carriage-inside', at: place, far: i > 0, car: i },
      ...(i === 0 ? [] : CARRIAGE_SIZE.saddles.map((from) => ({ model: 'carriage-saddle', at: at(x + from, y + i * storey, z), car: i - 1 }))),
    ]),
  ];
}
