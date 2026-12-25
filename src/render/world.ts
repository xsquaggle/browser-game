import { Matrix4, Vector3 } from 'three';
import type { Color } from 'three';
import { FITTINGS } from '../models/measures.ts';
import { getModel, modelIds } from '../models/registry.ts';
import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Mood } from '../techart/moods.ts';
import { CALL_HEIGHT, CALL_POWER } from '../techart/style/light-rig.ts';
import type { Lamp } from '../techart/style/light-rig.ts';
import { findBay } from './bays.ts';
import type { Bay } from './bays.ts';
import type { Builder } from './builder.ts';
import { Fittings } from './fittings.ts';
import { Fixtures } from './fixtures.ts';
import { Happenings } from './happenings.ts';
import type { InstanceLook } from './instance-pool.ts';
import { undersideOf } from './headroom.ts';
import type { Underside } from './headroom.ts';
import { lookOf } from './looks.ts';
import type { Look } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { MachineMotions, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import { Passengers } from './passengers.ts';
import { PegDrums } from './peg-drums.ts';
import { PlacementPreview } from './preview.ts';
import type { Quality } from './quality.ts';
import { ShedLight } from './shed-light.ts';
import { NO_STAGING } from './staging.ts';
import type { Staging } from './staging.ts';
import { Stage } from './stage.ts';
import { Strips } from './strips.ts';
import type { MarkedPeg } from './strips.ts';
import { CARRIAGE, worksOf } from './works.ts';

/** Seconds that a new machine takes to drop into its bay, and to settle there. */
const DROP = 0.16;
const SETTLE = 0.45;
const DROP_HEIGHT = 1.6;

const LAMP = 'work-lamp';
const LAMP_AT = new Matrix4().makeTranslation(FITTINGS[LAMP].x, FITTINGS[LAMP].y, FITTINGS[LAMP].z);

/** A lamp warms up and dies down in this many steps, because each one lays out all light anew. */
const DIMMER = 6;

const matrix = new Matrix4();
const bulb = new Vector3();
const settle = new Matrix4();
const look: InstanceLook = { glow: 0, snow: 0, highlight: 0, seed: 0 };

/** One kind of machine, and every copy of it. */
interface Machines {
  look: Look;
  batch: ModelBatch;
  underside: Underside;
}

/** The factory, redrawn from the simulation state on every frame. */
export class World {
  readonly stage = new Stage(120);
  /** The peg whose land is lit up, unless the player points at another. */
  markedPeg: MarkedPeg | null = null;
  /** The bay that calls the player. */
  markedBay: Pick<Bay, 'strip' | 'run' | 'bay'> | null = null;
  readonly #happenings = new Happenings(this.stage.content);
  readonly #strips = new Strips(this.stage.content, this.#happenings.falling);
  readonly #motions = new MachineMotions(this.#strips);
  readonly #machines = new Map<string, Machines>();
  readonly #fittings = new Fittings(this.stage.content, this.#strips);
  readonly #drums = new PegDrums(this.stage.content);
  readonly #lamps = modelIds().includes(LAMP) ? new ModelBatch(this.stage.content, LAMP, null) : null;
  readonly #fixtures = new Fixtures(this.stage.content);
  readonly #passengers = new Passengers(this.stage.content);
  readonly #light = new ShedLight(this.stage.light);
  readonly #preview = new PlacementPreview(this.stage.content);
  readonly #moment: Moment = { now: 0, passed: 0 };
  /** Where each machine stands, and for how many seconds it has. */
  readonly #standing = new Map<number, { at: string; seconds: number }>();
  #strip: ReadonlyState['strips'] | null = null;
  /** True while a scene has changed the light. */
  #staged = false;
  readonly #background: Color;

  constructor() {
    this.#background = this.stage.scene.background as Color;
    // The building brings a floor of its own.
    this.stage.backdrop.visible = !modelIds().includes('shed');
  }

  /** The passenger with this hat does something, such as saying a line. */
  act(hat: string, mood: Mood): void {
    this.#passengers.act(hat, mood);
  }

  setQuality(quality: Quality): void {
    this.#strips.setQuality(quality);
    this.#light.setQuality(quality);
  }

  /**
   * `alpha` is how far the frame lies between the last tick (0) and the next (1). `seconds` is
   * the real time since the last frame, `inside` 1 while the camera is in the carriage, and
   * `events` what the simulation has reported since then. `staging` is what a scene wants to look
   * different.
   */
  sync(real: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, inside: number, builder: Builder, seconds: number, events: readonly SimEvent[], staging: Staging = NO_STAGING): void {
    const state = staging.state ?? real;
    // Drawn up to one tick behind the simulation, so that both ends of a move are known.
    const now = state.tick - 1 + alpha;
    this.#moment.passed = Math.max(0, now - this.#moment.now);
    this.#moment.now = now;

    // Before anything else sets the light, so that no frame is drawn in the wrong one.
    if (this.#staged && !staging.light) this.#light.restore();
    this.#happenings.begin(state);
    this.#strips.sync(state, alpha, this.#moment, eye, this.#pointedPeg(state, builder) ?? this.markedPeg, events, staging.routes);
    this.#syncMachines(state, alpha, builder, seconds, staging);
    this.#fixtures.sync(state, worksOf(state), alpha, this.#moment, inside, seconds, staging);
    this.#syncPassengers(real, alpha, eye, events, staging);
    this.#syncLight(staging);
    this.#preview.sync(state, builder, seconds);
    this.#happenings.end(state, alpha, this.#moment, events, staging);
  }

  /** Upper carriages that had come down at the last frame. */
  #landed = 0;

  /** Who pointed out of the window at the last frame. */
  #pointing: string | null = null;

  /** True if the train was on its way at the last frame. */
  #travelled = false;

  #syncPassengers(real: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, events: readonly SimEvent[], { state = real, train }: Staging): void {
    // Until the train stands, they are who they were when it left. Their clock is always the game's own.
    const riding = train && !train.there ? real : state;
    const moment = { now: real.tick - 1 + alpha, passed: this.#moment.passed };
    const ridingOn = this.#travelled;
    this.#travelled = train !== undefined;
    const works = worksOf(state);
    const travel = travelOf(riding.strips[0]!, alpha);
    if (train?.landed === this.#landed + 1) this.#passengers.jolt(train.landed);
    this.#landed = train?.landed ?? 0;
    if (train?.points && train.points !== this.#pointing) this.#passengers.act(train.points, 'delight');
    this.#pointing = train?.points ?? null;
    if (!train) {
      this.#passengers.sync(riding, events, works, moment, travel, eye, undefined, ridingOn);
      return;
    }
    const { min, max } = works.carriage;
    const [first] = train.cars;
    const { x, y } = first!;
    const moved = { ...works, stage: { ...works.stage, y: works.stage.y + y }, carriage: { min: { ...min, x: min.x + x, y: min.y + y }, max: { ...max, x: max.x + x, y: max.y + y } } };
    const carriages = train.cars.map((car, i) => ({ x: car.x - x, y: car.y - y + i * CARRIAGE.storey }));
    this.#passengers.sync(riding, events, moved, moment, travel, eye, carriages, ridingOn);
  }

  #syncLight({ background, light }: Staging): void {
    this.stage.scene.background = background ?? this.#background;
    light?.(this.stage.light);
    this.#staged = light !== undefined;
  }

  #pointedPeg(state: ReadonlyState, { peg }: Builder): MarkedPeg | null {
    const machine = peg && state.machines.find(({ id }) => id === peg.machine);
    return machine ? { strip: machine.strip, peg: peg.peg } : null;
  }

  #syncMachines(state: ReadonlyState, alpha: number, builder: Builder, seconds: number, { outside, routes, lamps: staged = [] }: Staging): void {
    const { hovered, selected, tool } = builder.status;
    this.#noticeArrivals(state, seconds);
    this.#motions.sync(state);
    this.#fittings.begin(state, this.#moment, seconds);
    this.#drums.begin();
    this.#lamps?.begin();
    this.#strips.headroom.begin();
    const lamps: Lamp[] = [...staged];
    // Only the stage lies in the sun. What stands on the other runs would cast shadows that no one sees.
    const dawn = worksOf(state).stage.y - 1;
    const marked = this.markedBay && findBay(state, this.markedBay);
    for (const { batch } of this.#machines.values()) batch.begin();
    for (const machine of outside ? [] : state.machines) {
      const row = state.strips.findIndex((s) => s.id === machine.strip);
      const strip = state.strips[row];
      const bay = findBay(state, machine);
      if (!strip || !bay) continue;
      const { batch, underside, look: { strikeAt } } = this.#machinesOf(machine.kind);
      const input = this.#motions.input(machine, strip, bay.place, state.tick, alpha, this.#moment, strikeAt);
      const { peg } = builder;
      look.glow = input.working;
      look.seed = input.phase;
      look.highlight = machine.id === selected ? 1 : machine.id === hovered && tool === 'hand' && !peg ? 0.6 : 0;
      matrix.copy(bay.matrix)
        .multiply(landing(this.#standing.get(machine.id)?.seconds ?? Infinity))
        .multiply(this.#fittings.jolt(machine.id, settle));
      const casts = bay.matrix.elements[13]! > dawn;
      batch.add(matrix, input, look, casts);
      this.#happenings.noticeMachine(machine.id, machine.kind, bay.matrix, input, seconds);
      this.#strips.headroom.add(row, strip, bay, underside, batch.poses, routes?.[row]);
      this.#fittings.add(machine, row, strip, bay, strikeAt, matrix, input, look, casts, routes?.[row]);
      const pointed = peg?.machine === machine.id ? peg.peg : null;
      this.#drums.add(machine, bay, matrix, travelOf(strip, alpha), seconds, input.working, pointed, casts);
      this.#lamps?.add(matrix.multiply(LAMP_AT), input, look, casts);
      if (bay !== marked) lamps.push(lampOver(bay, Math.round(input.working * DIMMER) / DIMMER));
    }
    if (marked && !outside) lamps.push(callingLight(marked));
    for (const { batch } of this.#machines.values()) batch.end();
    this.#fittings.end();
    this.#drums.end(state.machines);
    this.#lamps?.end();
    this.#strips.headroom.end();
    this.#light.sync(worksOf(state), lamps);
  }

  /** A machine that has just been put down drops into place. */
  #noticeArrivals(state: ReadonlyState, seconds: number): void {
    // Everything in a loaded save has long been standing.
    const loaded = state.strips !== this.#strip;
    this.#strip = state.strips;
    const gone = new Set(this.#standing.keys());
    for (const { id, strip, run, bay } of state.machines) {
      gone.delete(id);
      const at = `${strip}/${run}/${bay}`;
      const before = this.#standing.get(id);
      if (before?.at === at && !loaded) before.seconds += seconds;
      else this.#standing.set(id, { at, seconds: loaded ? Infinity : seconds });
    }
    for (const id of gone) this.#standing.delete(id);
  }

  #machinesOf(kind: string): Machines {
    let machines = this.#machines.get(kind);
    if (!machines) {
      const looks = lookOf(kind);
      const animation = looks.animation === null ? null : getAnimation(looks.animation);
      machines = {
        look: looks,
        batch: new ModelBatch(this.stage.content, looks.model, animation),
        underside: undersideOf(getModel(looks.model).parts, (part) => animation?.[part] !== undefined),
      };
      this.#machines.set(kind, machines);
      machines.batch.begin();
    }
    return machines;
  }
}

function lampOver(bay: Bay, power: number): Lamp {
  const { x, y, z } = bulb.copy(FITTINGS[LAMP]).applyMatrix4(bay.matrix);
  return { x, y, z, power, up: bay.hanging };
}

/** Stands behind the whole bay, in place of the lamp of a machine there. */
function callingLight(bay: Bay): Lamp {
  const { x, y } = bulb.setFromMatrixPosition(bay.matrix);
  return { x, y: y + (bay.hanging ? -CALL_HEIGHT : CALL_HEIGHT), z: 0, power: CALL_POWER, up: bay.hanging, calls: true };
}

/** How a machine that was put down `seconds` ago differs from one that stands. */
function landing(seconds: number): Matrix4 {
  if (seconds >= DROP + SETTLE) return settle.identity();
  if (seconds < DROP) return settle.makeTranslation(0, DROP_HEIGHT * (1 - (seconds / DROP) ** 2), 0);
  const t = (seconds - DROP) / SETTLE;
  const squash = 0.12 * Math.cos(t * Math.PI * 3) * (1 - t) ** 2;
  return settle.makeScale(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
}
