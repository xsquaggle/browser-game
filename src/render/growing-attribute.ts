import { DynamicDrawUsage, InstancedBufferAttribute } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';

/** An instance attribute refilled from scratch, which doubles in size when it is full. */
export class GrowingAttribute {
  readonly #name: string;
  readonly #size: 2 | 3 | 4;
  #array: Float32Array<ArrayBuffer>;
  #length = 0;

  constructor(name: string, size: 2 | 3 | 4) {
    this.#name = name;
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
    this.#reserve(this.#size);
    this.#array[this.#length] = x;
    this.#array[this.#length + 1] = y;
    if (this.#size > 2) this.#array[this.#length + 2] = z;
    if (this.#size > 3) this.#array[this.#length + 3] = w;
    this.#length += this.#size;
  }

  append(other: GrowingAttribute): void {
    this.#reserve(other.#length);
    this.#array.set(other.#array.subarray(0, other.#length), this.#length);
    this.#length += other.#length;
  }

  /** Hands the values to the geometry, uploading only the part in use. */
  end(geometry: BufferGeometry): void {
    let attribute = geometry.getAttribute(this.#name) as BufferAttribute | undefined;
    if (attribute?.array !== this.#array) {
      // Three.js cannot resize a buffer. Disposing frees the old ones and uploads all again.
      if (attribute) geometry.dispose();
      attribute = new InstancedBufferAttribute(this.#array, this.#size);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(this.#name, attribute);
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, this.#length);
    attribute.needsUpdate = true;
  }

  #reserve(more: number): void {
    let size = this.#array.length;
    while (this.#length + more > size) size *= 2;
    if (size === this.#array.length) return;
    const larger = new Float32Array(size);
    larger.set(this.#array);
    this.#array = larger;
  }
}
