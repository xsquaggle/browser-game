import { BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh } from 'three';
import type { Matrix4, Object3D } from 'three';
import { materialFor } from '../materials.ts';

/**
 * A fixed number of copies of one geometry, drawn in one call, and in none while nothing
 * happens. Refilled on every frame: begin(), add() per copy, end().
 */
export class EffectPool {
  readonly capacity: number;
  readonly #mesh: InstancedMesh;
  #count = 0;

  constructor(parent: Object3D, geometry: BufferGeometry, capacity: number, castShadow = false) {
    this.capacity = capacity;
    // The vertex data may belong to a model, so this is a geometry of our own around it.
    const own = new BufferGeometry();
    own.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
    const look = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    for (let i = 0; i < capacity; i++) look.setXYZW(i, 1, 0, 0, 0.5);
    own.setAttribute('instanceLook', look);

    this.#mesh = new InstancedMesh(own, materialFor('solid').surface, capacity);
    this.#mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.#mesh.castShadow = castShadow;
    this.#mesh.receiveShadow = true;
    this.#mesh.frustumCulled = false;
    this.#mesh.visible = false;
    this.#mesh.count = 0;
    parent.add(this.#mesh);
  }

  /** How many copies the last frame drew. */
  get count(): number {
    return this.#mesh.count;
  }

  begin(): void {
    this.#count = 0;
  }

  add(matrix: Matrix4): void {
    if (this.#count === this.capacity) return;
    this.#mesh.setMatrixAt(this.#count, matrix);
    this.#count += 1;
  }

  end(): void {
    const { instanceMatrix } = this.#mesh;
    this.#mesh.count = this.#count;
    this.#mesh.visible = this.#count > 0;
    if (this.#count === 0) return;
    instanceMatrix.clearUpdateRanges();
    instanceMatrix.addUpdateRange(0, this.#count * 16);
    instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    const { geometry } = this.#mesh;
    this.#mesh.removeFromParent();
    this.#mesh.dispose();
    geometry.setIndex(null);
    for (const name of Object.keys(geometry.attributes)) if (name !== 'instanceLook') geometry.deleteAttribute(name);
    geometry.dispose();
  }
}

/** A number in [0, 1) that follows from two others. Effects use no other chance, so they replay exactly. */
export function chance(seed: number, n: number): number {
  const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Events with a beginning, kept in a fixed number of places. When all are taken, the oldest makes room. */
export class Ring<T> {
  readonly #items: T[] = [];
  readonly #size: number;
  #next = 0;

  constructor(size: number) {
    this.#size = size;
  }

  push(item: T): void {
    this.#items[this.#next] = item;
    this.#next = (this.#next + 1) % this.#size;
  }

  clear(): void {
    this.#items.length = 0;
    this.#next = 0;
  }

  [Symbol.iterator](): Iterator<T> {
    return this.#items[Symbol.iterator]();
  }
}
