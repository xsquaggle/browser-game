import { DynamicDrawUsage, InstancedBufferAttribute, Mesh } from 'three';
import type { BufferAttribute, BufferGeometry, Object3D } from 'three';
import type { DrawMaterials } from '../techart/materials.ts';

/** Adds something that the strip's shader puts in place. */
export function addToStrip(parent: Object3D, geometry: BufferGeometry, { surface, shadow }: DrawMaterials): Mesh {
  const mesh = new Mesh(geometry, surface);
  if (shadow) mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  // The shader decides where this is, so three.js cannot know whether it is in view.
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

/** An instance attribute refilled from scratch, which doubles in size when it is full. */
export class GrowingAttribute {
  readonly #size: 2 | 4;
  #array: Float32Array<ArrayBuffer>;
  #length = 0;

  constructor(size: 2 | 4) {
    this.#size = size;
    this.#array = new Float32Array(size * 256);
  }

  get count(): number {
    return this.#length / this.#size;
  }

  begin(): void {
    this.#length = 0;
  }

  push(x: number, y: number, z = 0, w = 0): void {
    if (this.#length + this.#size > this.#array.length) {
      const larger = new Float32Array(this.#array.length * 2);
      larger.set(this.#array);
      this.#array = larger;
    }
    this.#array[this.#length] = x;
    this.#array[this.#length + 1] = y;
    if (this.#size > 2) {
      this.#array[this.#length + 2] = z;
      this.#array[this.#length + 3] = w;
    }
    this.#length += this.#size;
  }

  /** Hands the values to the geometry, uploading only the part in use. */
  end(geometry: BufferGeometry, name: string): void {
    let attribute = geometry.getAttribute(name) as BufferAttribute | undefined;
    if (attribute?.array !== this.#array) {
      // Three.js cannot resize a buffer. Disposing frees the old ones and uploads all again.
      if (attribute) geometry.dispose();
      attribute = new InstancedBufferAttribute(this.#array, this.#size);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, this.#length);
    attribute.needsUpdate = true;
  }
}
