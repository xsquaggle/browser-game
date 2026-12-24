import { DynamicDrawUsage, InstancedMesh } from 'three';
import type { BufferGeometry, Material, Matrix4, Object3D } from 'three';

/**
 * Draws any number of copies of one geometry in one draw call. Refilled every frame:
 * begin(), add() per copy, end(). Grows by doubling and never shrinks.
 */
export class InstancePool {
  readonly #parent: Object3D;
  #mesh: InstancedMesh;
  #count = 0;

  constructor(parent: Object3D, geometry: BufferGeometry, material: Material) {
    this.#parent = parent;
    this.#mesh = this.#createMesh(geometry, material, 16);
  }

  begin(): void {
    this.#count = 0;
  }

  add(matrix: Matrix4): void {
    if (this.#count === this.#mesh.instanceMatrix.count) this.#grow();
    matrix.toArray(this.#mesh.instanceMatrix.array, this.#count * 16);
    this.#count += 1;
  }

  end(): void {
    const mesh = this.#mesh;
    mesh.count = this.#count;
    mesh.visible = this.#count > 0;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, this.#count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }

  #grow(): void {
    const old = this.#mesh;
    this.#mesh = this.#createMesh(old.geometry, old.material as Material, old.instanceMatrix.count * 2);
    this.#mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    old.removeFromParent();
    // Frees the instance buffer only. The geometry and material live on in the new mesh.
    old.dispose();
  }

  #createMesh(geometry: BufferGeometry, material: Material, capacity: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Copies are spread over the whole world, so culling them as one object is no use.
    mesh.frustumCulled = false;
    this.#parent.add(mesh);
    return mesh;
  }
}
