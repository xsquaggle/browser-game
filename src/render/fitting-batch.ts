import { Matrix4 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import type { FittingModel, ModelPart } from '../models/types.ts';
import { getAnimation, hasAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { Rig } from './rig.ts';

interface Fitting {
  rig: Rig;
  /** Draws each part, in the order of the model's parts. */
  pools: readonly InstancePool[];
  mounts: NonNullable<FittingModel['mounts']>;
}

const world = new Matrix4();

/** Draws what machines are fitted with. All kinds are in one batch, because they share the nuts that hold them. */
export class FittingBatch {
  readonly #parent: Object3D;
  readonly #fittings = new Map<string, Fitting>();
  readonly #pools = new Map<BufferGeometry, InstancePool>();

  constructor(parent: Object3D) {
    this.#parent = parent;
  }

  begin(): void {
    for (const pool of this.#pools.values()) pool.begin();
  }

  /** `at` is where the machine of this kind stands. Writes how the fitting leans there into `input`. */
  add(id: string, kind: string, at: Matrix4, input: AnimationInput, look: Readonly<InstanceLook> = PLAIN_LOOK): void {
    const { rig, pools, mounts } = this.#fittingOf(id);
    const { moved, lean = 0 } = mounts[kind] ?? {};
    input.lean = lean;
    rig.pose(moved ? world.multiplyMatrices(at, moved) : at, input);
    for (let i = 0; i < pools.length; i++) pools[i]!.add(rig.poses[i]!, look);
  }

  end(): void {
    for (const pool of this.#pools.values()) pool.end();
  }

  dispose(): void {
    for (const pool of this.#pools.values()) pool.dispose();
  }

  #fittingOf(id: string): Fitting {
    let fitting = this.#fittings.get(id);
    if (!fitting) {
      const model = getModel(id);
      if (model.class !== 'fitting') throw new Error(`Model "${id}" goes onto a machine, so it must be a fitting`);
      fitting = {
        rig: new Rig(model.parts, hasAnimation(id) ? getAnimation(id) : null),
        pools: model.parts.map((part) => this.#poolFor(part)),
        mounts: model.mounts ?? {},
      };
      this.#fittings.set(id, fitting);
    }
    return fitting;
  }

  #poolFor({ geometry, material, castsShadow }: ModelPart): InstancePool {
    let pool = this.#pools.get(geometry);
    if (!pool) {
      pool = new InstancePool(this.#parent, geometry, materialFor(material).surface, castsShadow !== false);
      this.#pools.set(geometry, pool);
      pool.begin();
    }
    return pool;
  }
}
