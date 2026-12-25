import type { BufferGeometry, Material, Matrix4, Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import type { Animation, AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { Rig } from './rig.ts';

/** Draws every copy of one model, one draw call per part. Parts that share a geometry share the call. */
export class ModelBatch {
  /** Where each part of the last copy added is in the world, in the order of the model's parts. */
  readonly poses: readonly Matrix4[];
  readonly #rig: Rig;
  readonly #pools: readonly InstancePool[];

  /** The pool of each part. Parts with the same geometry share one. */
  readonly #poolOf: readonly InstancePool[];

  /**
   * With `instead`, every part is drawn in that and casts no shadow. For the placement preview.
   * `carrier` is the machine that a fitting sits on.
   */
  constructor(parent: Object3D, modelId: string, animation: Animation | null, { instead, carrier }: { instead?: Material; carrier?: ModelBatch } = {}) {
    const { parts } = getModel(modelId);
    this.#rig = new Rig(parts, animation, carrier ? carrier.#rig : null);
    this.poses = this.#rig.poses;
    const pools = new Map<BufferGeometry, InstancePool>();
    this.#poolOf = parts.map(({ geometry, material, castsShadow }) => {
      const pool = pools.get(geometry) ?? new InstancePool(parent, geometry, instead ?? materialFor(material).surface, !instead && castsShadow !== false);
      pools.set(geometry, pool);
      return pool;
    });
    this.#pools = [...pools.values()];
  }

  begin(): void {
    for (const pool of this.#pools) pool.begin();
  }

  add(world: Matrix4, input: AnimationInput, look: Readonly<InstanceLook> = PLAIN_LOOK): void {
    this.#rig.pose(world, input);
    for (let i = 0; i < this.#poolOf.length; i++) this.#poolOf[i]!.add(this.poses[i]!, look);
  }

  end(): void {
    for (const pool of this.#pools) pool.end();
  }

  dispose(): void {
    for (const pool of this.#pools) pool.dispose();
  }
}
