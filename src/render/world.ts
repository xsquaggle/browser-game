import { Matrix4, Vector3 } from 'three';
import { CELL_LENGTH, TICKS_PER_SECOND, bayPlace, pathPoints } from '../sim/index.ts';
import type { DeepReadonly, Machine, PathPoint, ReadonlyState, Strip } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { lookOf } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { Stage } from './stage.ts';
import { Strips } from './strips.ts';

const GOLDEN = 0.618033988749895;

const matrix = new Matrix4();
const input: AnimationInput = { time: 0, travel: 0, sinceStrike: 0, charge: 0, phase: 0 };

/** The factory, redrawn from the simulation state on every frame. Keeps no state of its own. */
export class World {
  readonly stage = new Stage(120);
  readonly #strips = new Strips(this.stage.content);
  readonly #batches = new Map<string, ModelBatch>();
  readonly #points = new WeakMap<object, PathPoint[]>();

  constructor() {
    // PLACEHOLDER box and aim, until the shed has its real stage.
    this.stage.light.setDay(new Vector3(-14, 11, -30), new Vector3(200, 60, 12));
    this.stage.light.aimSun(new Vector3(18, 14, -4), 34, 14, 4096);
  }

  /** `alpha` is how far the frame lies between the last tick (0) and the next (1). */
  sync(state: ReadonlyState, alpha: number): void {
    this.#strips.sync(state, alpha);

    for (const batch of this.#batches.values()) batch.begin();
    // Drawn up to one tick behind the simulation, so that both ends of a move are known.
    const now = state.tick - 1 + alpha;
    input.time = now / TICKS_PER_SECOND;
    for (const machine of state.machines) {
      const strip = state.strips.find((s) => s.id === machine.strip);
      if (!strip || !this.#stand(machine, strip)) continue;
      input.travel = strip.steps + strip.phase - strip.moved * (1 - alpha);
      input.sinceStrike = machine.struckAt === 0 ? 1e6 : Math.max(0, now - machine.struckAt) / TICKS_PER_SECOND;
      input.charge = machine.charge;
      input.phase = (machine.id * GOLDEN) % 1;
      this.#batch(machine.kind).add(matrix, input);
    }
    for (const batch of this.#batches.values()) batch.end();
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

  #batch(kind: string): ModelBatch {
    let batch = this.#batches.get(kind);
    if (!batch) {
      const { model, animation } = lookOf(kind);
      batch = new ModelBatch(this.stage.content, model, animation === null ? null : getAnimation(animation));
      this.#batches.set(kind, batch);
    }
    return batch;
  }
}
