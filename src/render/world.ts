import { Matrix4, Vector3 } from 'three';
import { FITTINGS } from '../models/measures.ts';
import { modelIds } from '../models/registry.ts';
import type { ReadonlyState } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { Lamp } from '../techart/style/light-rig.ts';
import { findBay } from './bays.ts';
import type { Builder } from './builder.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookOf } from './looks.ts';
import type { Look } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { MachineMotions, travelOf } from './motion.ts';
import type { Moment } from './motion.ts';
import { PegDrums } from './peg-drums.ts';
import { PlacementPreview } from './preview.ts';
import { ShedLight } from './shed-light.ts';
import { Stage } from './stage.ts';
import { Strips } from './strips.ts';
import { worksOf } from './works.ts';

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

/** The factory, redrawn from the simulation state on every frame. */
export class World {
  readonly stage = new Stage(120);
  readonly #strips = new Strips(this.stage.content);
  readonly #motions = new MachineMotions();
  readonly #machines = new Map<string, { look: Look; batch: ModelBatch }>();
  readonly #drums = new PegDrums(this.stage.content);
  readonly #lamps = modelIds().includes(LAMP) ? new ModelBatch(this.stage.content, LAMP, null) : null;
  readonly #light = new ShedLight(this.stage.light);
  readonly #preview = new PlacementPreview(this.stage.content);
  readonly #moment: Moment = { now: 0, passed: 0 };
  /** Where each machine stands, and for how many seconds it has. */
  readonly #standing = new Map<number, { at: string; seconds: number }>();
  #strip: ReadonlyState['strips'] | null = null;

  /**
   * `alpha` is how far the frame lies between the last tick (0) and the next (1). `seconds` is
   * the real time since the last frame.
   */
  sync(state: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, builder: Builder, seconds: number): void {
    // Drawn up to one tick behind the simulation, so that both ends of a move are known.
    const now = state.tick - 1 + alpha;
    this.#moment.passed = Math.max(0, now - this.#moment.now);
    this.#moment.now = now;

    this.#strips.sync(state, alpha, this.#moment, eye);
    this.#syncMachines(state, alpha, builder, seconds);
    this.#preview.sync(state, builder, seconds);
  }

  #syncMachines(state: ReadonlyState, alpha: number, builder: Builder, seconds: number): void {
    const { hovered, selected, tool } = builder.status;
    this.#noticeArrivals(state, seconds);
    this.#motions.sync(state);
    this.#drums.begin();
    this.#lamps?.begin();
    const lamps: Lamp[] = [];
    for (const { batch } of this.#machines.values()) batch.begin();
    for (const machine of state.machines) {
      const strip = state.strips.find((s) => s.id === machine.strip);
      const bay = findBay(state, machine);
      if (!strip || !bay) continue;
      const { batch, look: { strikeAt } } = this.#machinesOf(machine.kind);
      const input = this.#motions.input(machine, strip, bay.place, state.tick, alpha, this.#moment, strikeAt);
      const { peg } = builder;
      look.glow = input.working;
      look.seed = input.phase;
      look.highlight = machine.id === selected ? 1 : machine.id === hovered && tool === 'hand' && !peg ? 0.6 : 0;
      matrix.copy(bay.matrix).multiply(landing(this.#standing.get(machine.id)?.seconds ?? Infinity));
      batch.add(matrix, input, look);
      const pointed = peg?.machine === machine.id ? peg.peg : null;
      this.#drums.add(machine, bay, matrix, travelOf(strip, alpha), seconds, input.working, pointed);
      this.#lamps?.add(matrix.multiply(LAMP_AT), input, look);
      bulb.copy(FITTINGS[LAMP]).applyMatrix4(bay.matrix);
      lamps.push({ x: bulb.x, y: bulb.y, z: bulb.z, power: Math.round(input.working * DIMMER) / DIMMER, up: bay.hanging });
    }
    for (const { batch } of this.#machines.values()) batch.end();
    this.#drums.end(state.machines);
    this.#lamps?.end();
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

  #machinesOf(kind: string): { look: Look; batch: ModelBatch } {
    let machines = this.#machines.get(kind);
    if (!machines) {
      const looks = lookOf(kind);
      const animation = looks.animation === null ? null : getAnimation(looks.animation);
      machines = { look: looks, batch: new ModelBatch(this.stage.content, looks.model, animation) };
      this.#machines.set(kind, machines);
      machines.batch.begin();
    }
    return machines;
  }
}

/** How a machine that was put down `seconds` ago differs from one that stands. */
function landing(seconds: number): Matrix4 {
  if (seconds >= DROP + SETTLE) return settle.identity();
  if (seconds < DROP) return settle.makeTranslation(0, DROP_HEIGHT * (1 - (seconds / DROP) ** 2), 0);
  const t = (seconds - DROP) / SETTLE;
  const squash = 0.12 * Math.cos(t * Math.PI * 3) * (1 - t) ** 2;
  return settle.makeScale(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
}
