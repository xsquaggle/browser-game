import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Material, Object3D } from 'three';
import { restMatrix } from '../models/bounds.ts';
import { getModel } from '../models/registry.ts';
import type { Animation, AnimationInput, PartPose } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';

interface BatchPart {
  pool: InstancePool;
  /** Rest pose relative to the parent part. */
  rest: Matrix4;
  parent: BatchPart | null;
  animate: Animation[string] | null;
  /** Pose of the current copy in world space. Children read it. */
  world: Matrix4;
}

// Scratch values. Nothing below allocates per copy.
const pose: PartPose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3() };
const turn = new Quaternion();
const local = new Matrix4();

/** Draws every copy of one model, one draw call per part. */
export class ModelBatch {
  /** Where each part of the last copy added is in the world, in the order of the model's parts. */
  readonly poses: readonly Matrix4[];
  readonly #parts: BatchPart[] = [];

  /** With `instead`, every part is drawn in that and casts no shadow. For the placement preview. */
  constructor(parent: Object3D, modelId: string, animation: Animation | null, instead?: Material) {
    const byName = new Map<string, BatchPart>();
    for (const part of getModel(modelId).parts) {
      const surface = instead ?? materialFor(part.material).surface;
      const castShadow = !instead && part.castsShadow !== false;
      const batchPart: BatchPart = {
        pool: new InstancePool(parent, part.geometry, surface, castShadow),
        rest: restMatrix(part),
        parent: part.parent === undefined ? null : (byName.get(part.parent) ?? null),
        animate: animation?.[part.name] ?? null,
        world: new Matrix4(),
      };
      byName.set(part.name, batchPart);
      this.#parts.push(batchPart);
    }
    this.poses = this.#parts.map((part) => part.world);
    for (const name of Object.keys(animation ?? {})) {
      if (!byName.has(name)) throw new Error(`Animation moves "${name}", which model "${modelId}" lacks`);
    }
  }

  begin(): void {
    for (const part of this.#parts) part.pool.begin();
  }

  add(world: Matrix4, input: AnimationInput, look: Readonly<InstanceLook> = PLAIN_LOOK): void {
    for (const part of this.#parts) {
      part.world.multiplyMatrices(part.parent?.world ?? world, part.rest);
      if (part.animate) {
        pose.position.set(0, 0, 0);
        pose.rotation.set(0, 0, 0);
        pose.scale.set(1, 1, 1);
        part.animate(pose, input);
        part.world.multiply(local.compose(pose.position, turn.setFromEuler(pose.rotation), pose.scale));
      }
      part.pool.add(part.world, look);
    }
  }

  end(): void {
    for (const part of this.#parts) part.pool.end();
  }

  dispose(): void {
    for (const part of this.#parts) part.pool.dispose();
  }
}
