import { Matrix4, Vector3 } from 'three';
import type { ReadonlyState } from '../sim/index.ts';
import { TEST_CYCLE_TICKS, TICKS_PER_SECOND } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { lookOf } from './looks.ts';
import { ModelBatch } from './model-batch.ts';
import { Stage } from './stage.ts';

const QUARTER = Math.PI / 2;
const GOLDEN = 0.618033988749895;

const matrix = new Matrix4();
const input: AnimationInput = { time: 0, progress: 0, activity: 1, phase: 0 };

/** The factory, redrawn from the simulation state on every frame. Keeps no state of its own. */
export class World {
  readonly stage = new Stage(60);
  readonly #batches = new Map<string, ModelBatch>();

  constructor() {
    this.stage.aimSun(new Vector3(0, 0, 0), 30);
  }

  /** `alpha` is how far the frame lies between the last tick (0) and the next (1). */
  sync(state: ReadonlyState, alpha: number): void {
    for (const batch of this.#batches.values()) batch.begin();

    input.time = (state.tick + alpha) / TICKS_PER_SECOND;
    for (const machine of state.machines) {
      input.progress = Math.min(1, (machine.progress + alpha) / TEST_CYCLE_TICKS);
      input.phase = (machine.id * GOLDEN) % 1;
      const { x, y, z } = machine.position;
      matrix.makeRotationY(machine.turns * QUARTER).setPosition(x, y, z);
      this.#batch(machine.kind).add(matrix, input);
    }

    for (const item of state.items) {
      const { position: to, previous: from } = item;
      // Drawn one tick behind the simulation, so that both ends are known.
      matrix.makeTranslation(
        from.x + (to.x - from.x) * alpha,
        from.y + (to.y - from.y) * alpha,
        from.z + (to.z - from.z) * alpha,
      );
      this.#batch(item.kind).add(matrix);
    }

    for (const batch of this.#batches.values()) batch.end();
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
