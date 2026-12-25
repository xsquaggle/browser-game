import type { Material, Matrix4, Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import type { Animation, AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { Rig } from './rig.ts';

/** Draws every copy of one model, one draw call per part. */
export class ModelBatch {
  /** Where each part of the last copy added is in the world, in the order of the model's parts. */
  readonly poses: readonly Matrix4[];
  readonly #rig: Rig;
  readonly #pools: readonly InstancePool[];

  /** With `instead`, every part is drawn in that and casts no shadow. For the placement preview. */
  constructor(parent: Object3D, modelId: string, animation: Animation | null, instead?: Material) {
    const { parts } = getModel(modelId);
    this.#rig = new Rig(parts, animation);
    this.poses = this.#rig.poses;
    this.#pools = parts.map(({ geometry, material, castsShadow }) => {
      const pool = new InstancePool(parent, geometry, instead ?? materialFor(material).surface, !instead && castsShadow !== false);
      pool.name = instead ? 'preview' : modelId;
      return pool;
    });
  }

  begin(): void {
    for (const pool of this.#pools) pool.begin();
  }

  /** `casts` is false where the sun does not reach. */
  add(world: Matrix4, input: AnimationInput, look: Readonly<InstanceLook> = PLAIN_LOOK, casts = true): void {
    this.#rig.pose(world, input);
    for (let i = 0; i < this.#pools.length; i++) this.#pools[i]!.add(this.poses[i]!, look, casts);
  }

  end(): void {
    for (const pool of this.#pools) pool.end();
  }

  dispose(): void {
    for (const pool of this.#pools) pool.dispose();
  }
}
