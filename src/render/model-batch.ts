import type { BufferGeometry, Material, Matrix4, Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import type { Animation, AnimationInput } from '../techart/animation.ts';
import { materialFor } from '../techart/materials.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import type { InstanceLook } from './instance-pool.ts';
import { Rig } from './rig.ts';

/** Draws every copy of one model, one draw call per part. Parts of the same shape, such as a pair of wheels, share one. */
export class ModelBatch {
  /** Where each part of the last copy added is in the world, in the order of the model's parts. */
  readonly poses: readonly Matrix4[];
  readonly #rig: Rig;
  readonly #pools: readonly InstancePool[];
  /** The pool of each part, in the order of the parts. Null for a part that is left out. */
  readonly #poolOf: readonly (InstancePool | null)[];

  /**
   * With `instead`, every part is drawn in that and casts no shadow. For the placement preview. On show in the model room
   * every part casts one, because that costs nothing there, and those that are named in `without` are left out.
   */
  constructor(parent: Object3D, modelId: string, animation: Animation | null, instead?: Material, onShow?: { without: readonly string[] }) {
    const { parts } = getModel(modelId);
    this.#rig = new Rig(parts, animation);
    this.poses = this.#rig.poses;
    const made: { geometry: BufferGeometry; surface: Material; casts: boolean; pool: InstancePool }[] = [];
    this.#poolOf = parts.map(({ name, geometry, material, castsShadow }) => {
      if (onShow?.without.includes(name)) return null;
      const surface = instead ?? materialFor(material).surface;
      const casts = !instead && (onShow !== undefined || castsShadow !== false);
      const twin = made.find((other) => other.surface === surface && other.casts === casts && isSameShape(other.geometry, geometry));
      if (twin) return twin.pool;
      const pool = new InstancePool(parent, geometry, surface, casts);
      pool.name = instead ? 'preview' : modelId;
      made.push({ geometry, surface, casts, pool });
      return pool;
    });
    this.#pools = made.map(({ pool }) => pool);
  }

  begin(): void {
    for (const pool of this.#pools) pool.begin();
  }

  /** `casts` is false where the sun does not reach. */
  add(world: Matrix4, input: AnimationInput, look: Readonly<InstanceLook> = PLAIN_LOOK, casts = true): void {
    this.#rig.pose(world, input);
    for (let i = 0; i < this.#poolOf.length; i++) this.#poolOf[i]?.add(this.poses[i]!, look, casts);
  }

  end(): void {
    for (const pool of this.#pools) pool.end();
  }

  dispose(): void {
    for (const pool of this.#pools) pool.dispose();
  }
}

/** Models build each part anew, so two wheels are twins only by what is in their buffers. */
export function isSameShape(a: BufferGeometry, b: BufferGeometry): boolean {
  if (a === b) return true;
  const names = Object.keys(a.attributes);
  if (names.length !== Object.keys(b.attributes).length || !isSame(a.index?.array, b.index?.array)) return false;
  return names.every((name) => isSame(a.attributes[name]?.array, b.attributes[name]?.array));
}

function isSame(a: ArrayLike<number> | undefined, b: ArrayLike<number> | undefined): boolean {
  if (a === undefined || b === undefined || a.length !== b.length) return a === b;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
