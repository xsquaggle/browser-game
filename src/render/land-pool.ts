import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import type { DrawMaterials } from '../techart/materials.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { addToStrip, onlyCastShadow } from './land.ts';

/** Whether copies cast a shadow, or are nothing but a shadow. */
export type Shadow = 'also' | 'none' | 'only';

export interface LandCopy {
  size?: number;
  turn?: number;
  inkA?: number;
  inkB?: number;
  snow?: boolean;
  /** Metres above flat ground. */
  rise?: number;
  /** How the land goes on from there. Only for the placement `draped`. */
  lie?: Lie;
  /** Which shape it shows. Only for the placement `severalBent`. */
  variety?: number;
}

/**
 * How land goes on around a spot: what it climbs for each metre along the strip and for each to the
 * front, and what it bends upwards along both, for each metre squared.
 */
export type Lie = readonly [along: number, front: number, bendAlong: number, bendFront: number];

const LEVEL: Lie = [0, 0, 0, 0];

/** Every copy of one thing that belongs to the land itself. One draw call, or two if it casts a shadow as well. */
export class LandPool {
  readonly #onStrip = new GrowingAttribute('onStrip', 4);
  readonly #stripBase = new GrowingAttribute('stripBase', 2);
  readonly #landLie: GrowingAttribute | null;
  readonly #variety: GrowingAttribute | null;
  readonly #livery = new GrowingAttribute('livery', 2);
  readonly #look = new GrowingAttribute('instanceLook', 4);
  readonly #geometry = new InstancedBufferGeometry();
  readonly #mesh: Mesh;
  readonly #onlyShadow: boolean;

  constructor(parent: Object3D, name: string, geometry: BufferGeometry, materials: DrawMaterials, shadow: Shadow, draped = false) {
    this.#landLie = draped ? new GrowingAttribute('landLie', 4) : null;
    this.#variety = geometry.hasAttribute('ofVariety') ? new GrowingAttribute('variety', 1) : null;
    this.#geometry.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) this.#geometry.setAttribute(name, attribute);
    this.#mesh = addToStrip(parent, name, this.#geometry, materials, shadow !== 'none');
    this.#onlyShadow = shadow === 'only';
    if (this.#onlyShadow) onlyCastShadow(this.#mesh, this.#geometry, () => this.#onStrip.count);
  }

  begin(): void {
    for (const attribute of this.#attributes()) attribute.begin();
  }

  add(strip: number, along: number, z: number, { size = 1, turn = 0, inkA = 0, inkB = 0, snow = false, rise = 0, lie = LEVEL, variety = 0 }: LandCopy = {}): void {
    this.#onStrip.push(along, z, turn, size);
    this.#stripBase.push(strip, rise);
    this.#landLie?.push(...lie);
    this.#variety?.push(variety);
    this.#livery.push(inkA, inkB);
    this.#look.push(0, snow ? 1 : 0, 0, 0.5);
  }

  end(): void {
    for (const attribute of this.#attributes()) attribute.end(this.#geometry);
    if (!this.#onlyShadow) this.#geometry.instanceCount = this.#onStrip.count;
    this.#mesh.visible = this.#onStrip.count > 0;
  }

  #attributes(): GrowingAttribute[] {
    return [this.#onStrip, this.#stripBase, this.#livery, this.#look, this.#landLie, this.#variety].filter((one) => one !== null);
  }
}
