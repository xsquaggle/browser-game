import { Matrix4, Vector3 } from 'three';
import { CELL_LENGTH, bayPlace, pathPoints } from '../sim/index.ts';
import type { DeepReadonly, Machine, PathPoint, ReadonlyState, Strip } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { InstanceLook } from './instance-pool.ts';
import { lookOf } from './looks.ts';
import type { Look } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { MachineMotions } from './motion.ts';
import type { Moment } from './motion.ts';
import { Stage } from './stage.ts';
import { Strips } from './strips.ts';

const matrix = new Matrix4();
const look: InstanceLook = { glow: 0, snow: 0, highlight: 0, seed: 0 };

/** The factory, redrawn from the simulation state on every frame. */
export class World {
  readonly stage = new Stage(120);
  readonly #strips = new Strips(this.stage.content);
  readonly #motions = new MachineMotions();
  readonly #machines = new Map<string, { look: Look; batch: ModelBatch }>();
  readonly #points = new WeakMap<object, PathPoint[]>();
  readonly #moment: Moment = { now: 0, passed: 0 };

  constructor() {
    // PLACEHOLDER box and aim, until the shed has its real stage.
    this.stage.light.setDay(new Vector3(-14, 11, -30), new Vector3(200, 60, 12));
    this.stage.light.aimSun(new Vector3(18, 14, -4), 34, 14, 4096);
  }

  /** `alpha` is how far the frame lies between the last tick (0) and the next (1). */
  sync(state: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }): void {
    // Drawn up to one tick behind the simulation, so that both ends of a move are known.
    const now = state.tick - 1 + alpha;
    this.#moment.passed = Math.max(0, now - this.#moment.now);
    this.#moment.now = now;

    this.#strips.sync(state, alpha, this.#moment, eye);
    this.#syncMachines(state, alpha);
  }

  #syncMachines(state: ReadonlyState, alpha: number): void {
    this.#motions.sync(state);
    for (const { batch } of this.#machines.values()) batch.begin();
    for (const machine of state.machines) {
      const strip = state.strips.find((s) => s.id === machine.strip);
      if (!strip || !this.#stand(machine, strip)) continue;
      const { batch, look: { strikeAt } } = this.#machinesOf(machine.kind);
      const input = this.#motions.input(machine, strip, state.tick, alpha, this.#moment, strikeAt);
      look.glow = input.working;
      look.seed = input.phase;
      batch.add(matrix, input, look);
    }
    for (const { batch } of this.#machines.values()) batch.end();
  }

  /** Puts `matrix` over the middle of the cell that the machine acts on. */
  #stand(machine: DeepReadonly<Machine>, strip: DeepReadonly<Strip>): boolean {
    const place = bayPlace(strip.path, machine.run, machine.bay);
    if (place === null) return false;
    let points = this.#points.get(strip.path);
    if (!points) {
      points = pathPoints(strip.path);
      this.#points.set(strip.path, points);
    }
    const { x, y, angle } = points[place]!;
    const half = CELL_LENGTH / 2;
    matrix.makeRotationZ(angle).setPosition(x + Math.cos(angle) * half, y + Math.sin(angle) * half, strip.path.z);
    return true;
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
