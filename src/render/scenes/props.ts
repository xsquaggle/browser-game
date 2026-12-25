import type { Matrix4, Object3D } from 'three';
import { getModel, hasModel } from '../../models/registry.ts';
import { getAnimation, hasAnimation } from '../../techart/animation.ts';
import type { AnimationInput } from '../../techart/animation.ts';
import { ModelBatch } from '../model-batch.ts';
import { idleInput } from '../motion.ts';

/** Models that a scene brings along. One that nobody has made yet is left out. */
export class Props {
  readonly #parent: Object3D;
  readonly #batches = new Map<string, ModelBatch>();
  readonly #input = idleInput();
  #shades = true;

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  /** `shades` if they cast shadows. */
  begin(shades = true): void {
    for (const batch of this.#batches.values()) batch.begin();
    this.#shades = shades;
  }

  add(model: string, at: Matrix4, input: Partial<Pick<AnimationInput, 'amount' | 'working' | 'travel' | 'time' | 'phase'>> = {}): void {
    if (!hasModel(model)) return;
    let batch = this.#batches.get(model);
    if (!batch) {
      batch = new ModelBatch(this.#parent, model, hasAnimation(model) ? getAnimation(model) : null);
      batch.begin();
      this.#batches.set(model, batch);
    }
    batch.add(at, Object.assign(this.#input, { amount: 0, working: 0, travel: 0, time: 0, phase: 0 }, input), { glow: 1, snow: 0, highlight: 0, seed: 0.5 }, this.#shades);
  }

  end(): void {
    for (const batch of this.#batches.values()) batch.end();
  }

  dispose(): void {
    for (const batch of this.#batches.values()) batch.dispose();
    this.#batches.clear();
  }
}

/** Whether a model exists, for a scene that has something else to show until then. */
export const exists = (model: string): boolean => hasModel(model) && getModel(model).parts.length > 0;
