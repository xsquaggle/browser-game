import { BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh } from 'three';
import type { Material, Matrix4, Object3D } from 'three';

/**
 * What the surface shader may know about one copy, handed over as the attribute
 * `vec4 instanceLook` in this order. Every value goes from 0 to 1.
 */
export interface InstanceLook {
  /** How brightly its lamps and windows burn. */
  glow: number;
  snow: number;
  /** The pointer is on it, or the player has chosen it. */
  highlight: number;
  /** A constant for this copy, for small differences in tone. */
  seed: number;
}

export const PLAIN_LOOK: Readonly<InstanceLook> = { glow: 0, snow: 0, highlight: 0, seed: 0 };

/**
 * Draws any number of copies of one geometry in one draw call. Refilled every frame:
 * begin(), add() per copy, end(). Grows by doubling and never shrinks.
 */
export class InstancePool {
  readonly #parent: Object3D;
  readonly #castShadow: boolean;
  #mesh: InstancedMesh;
  #look: InstancedBufferAttribute;
  #count = 0;
  /** The copies that cast a shadow come first. This many. */
  #casting = 0;

  constructor(parent: Object3D, geometry: BufferGeometry, material: Material, castShadow = true) {
    this.#parent = parent;
    this.#castShadow = castShadow;
    this.#look = createLook(16);
    this.#mesh = this.#createMesh(geometry, material, 16);
  }

  /** Whose cost this is, on the bill that `check:budgets` writes. */
  set name(name: string) {
    this.#mesh.name = name;
  }

  begin(): void {
    this.#count = this.#casting = 0;
  }

  /** `casts` is false for a copy that stands where the sun does not reach, which saves drawing its shadow. */
  add(matrix: Matrix4, look: Readonly<InstanceLook> = PLAIN_LOOK, casts = true): void {
    if (this.#count === this.#mesh.instanceMatrix.count) this.#grow();
    let at = this.#count;
    if (casts) {
      // The first that casts none makes room.
      at = this.#casting;
      this.#mesh.instanceMatrix.array.copyWithin(this.#count * 16, at * 16, at * 16 + 16);
      this.#look.array.copyWithin(this.#count * 4, at * 4, at * 4 + 4);
      this.#casting += 1;
    }
    matrix.toArray(this.#mesh.instanceMatrix.array, at * 16);
    this.#look.setXYZW(at, look.glow, look.snow, look.highlight, look.seed);
    this.#count += 1;
  }

  end(): void {
    const mesh = this.#mesh;
    mesh.count = this.#count;
    mesh.visible = this.#count > 0;
    for (const attribute of [mesh.instanceMatrix, this.#look]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.#count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    release(this.#mesh);
  }

  #grow(): void {
    const old = { mesh: this.#mesh, look: this.#look };
    const capacity = old.mesh.instanceMatrix.count * 2;
    this.#look = createLook(capacity);
    this.#look.array.set(old.look.array);
    this.#mesh = this.#createMesh(old.mesh.geometry, old.mesh.material as Material, capacity);
    this.#mesh.instanceMatrix.array.set(old.mesh.instanceMatrix.array);
    this.#mesh.name = old.mesh.name;
    release(old.mesh);
  }

  #createMesh(geometry: BufferGeometry, material: Material, capacity: number): InstancedMesh {
    // Several pools may draw the same geometry, and each needs its own `instanceLook`. So this
    // is a new geometry around the same vertex data.
    const own = new BufferGeometry();
    own.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
    own.setAttribute('instanceLook', this.#look);

    const mesh = new InstancedMesh(own, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = this.#castShadow;
    mesh.onBeforeShadow = () => {
      mesh.count = this.#casting;
    };
    mesh.onAfterShadow = () => {
      mesh.count = this.#count;
    };
    mesh.receiveShadow = true;
    // Copies are spread over the whole world, so culling them as one object is no use.
    mesh.frustumCulled = false;
    this.#parent.add(mesh);
    return mesh;
  }
}

/** Frees the buffers that belong to one pool. The model's own vertex data stays, others draw it too. */
function release(mesh: InstancedMesh): void {
  const { geometry } = mesh;
  mesh.removeFromParent();
  mesh.dispose();
  geometry.setIndex(null);
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'instanceLook') geometry.deleteAttribute(name);
  }
  geometry.dispose();
}

function createLook(capacity: number): InstancedBufferAttribute {
  return new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
}
