import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import { LAND_FIELDS, cellCount, nextRandom } from '../sim/index.ts';
import type { DeepReadonly, LandField, ReadonlyState, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import { Ground, STRIP_WIDTH, isHidden, landHeight } from './ground.ts';
import { lookOf } from './looks.ts';
import { restMatrices } from './model-batch.ts';
import { GrowingAttribute, addToStrip } from './strip-mesh.ts';
import { StripPlacement } from './strip-placement.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Fields of a cell that put an object on it. */
const STANDING = ['tree', 'house', 'sheep'] as const satisfies readonly LandField[];

/** Draws every strip and all that stands on it. Reads the land once per tick. */
export class Strips {
  readonly #placement = new StripPlacement();
  readonly #ground: Ground;
  readonly #standing = new Map<string, StandingPool[]>();
  readonly #parent: Object3D;
  readonly #drawn: DrawnLand[] = [];
  #drawnTick = -1;
  #drawnStrips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D) {
    this.#parent = parent;
    this.#ground = new Ground(parent, this.#placement);
  }

  sync(state: ReadonlyState, alpha: number): void {
    const { strips } = state;
    for (const [index, strip] of strips.entries()) this.#placement.sync(index, strip, alpha);

    // Between ticks only the travel above has changed. A loaded save is another object.
    if (state.tick === this.#drawnTick && strips === this.#drawnStrips) return;
    this.#drawnTick = state.tick;
    this.#drawnStrips = strips;

    // Few cells change in a tick, so find those and leave the rest as they are.
    this.#drawn.length = strips.length;
    const changes = strips.map((strip, index) => (this.#drawn[index] ??= new DrawnLand()).update(strip));
    if (changes.some((slots) => slots === 'all')) this.#ground.rebuild(strips);
    else this.#ground.update(strips, changes as number[][]);

    const stirred = strips.some((strip, i) => changes[i] === 'all' || changes[i]!.length > 0 || !strip.joined);
    if (stirred) this.#replant(strips);
  }

  #replant(strips: readonly ReadonlyStrip[]): void {
    for (const pool of [...this.#standing.values()].flat()) pool.begin();
    for (const [index, strip] of strips.entries()) this.#plant(index, strip);
    for (const pool of [...this.#standing.values()].flat()) pool.end();
  }

  #plant(index: number, strip: ReadonlyStrip): void {
    const { land } = strip;
    const cells = cellCount(strip);
    for (let slot = 0; slot < cells; slot++) {
      if (isHidden(strip, slot)) continue;
      for (const [order, field] of STANDING.entries()) {
        if (land[field][slot] === 0) continue;
        // Everything random about a cell's look follows from its seed, so that it looks
        // the same on every frame and after loading a save.
        const random = { random: land.seed[slot]! * 8 + order };
        const into = nextRandom(random);
        const across = (nextRandom(random) - 0.5) * (STRIP_WIDTH - 1);
        const turn = nextRandom(random) * Math.PI * 2;
        const scale = 0.8 + nextRandom(random) * 0.4;
        const rise = landHeight(strip, slot - into, across);
        for (const pool of this.#pools(field)) {
          pool.onStrip.push(slot - into, strip.path.z + across, turn, scale);
          pool.stripBase.push(index, rise);
        }
      }
    }
  }

  #pools(kind: string): StandingPool[] {
    let pools = this.#standing.get(kind);
    if (!pools) {
      const parts = getModel(lookOf(kind).model);
      const rest = restMatrices(parts);
      pools = parts.map((part, i) => {
        const geometry = part.geometry.clone().applyMatrix4(rest[i]!);
        return new StandingPool(this.#parent, geometry, materialFor(part.material, this.#placement));
      });
      this.#standing.set(kind, pools);
    }
    return pools;
  }
}

/** Remembers a strip's land as last drawn, to tell which cells have changed since. */
class DrawnLand {
  #values = new Int32Array(0);
  #path: ReadonlyStrip['path'] | null = null;

  /** Returns the slots that changed, or 'all' if this is another strip or path. */
  update(strip: ReadonlyStrip): number[] | 'all' {
    const cells = cellCount(strip);
    const fresh = this.#path !== strip.path;
    if (fresh) this.#values = new Int32Array(cells * LAND_FIELDS.length);
    this.#path = strip.path;
    const changed = new Set<number>();
    for (const [f, field] of LAND_FIELDS.entries()) {
      const values = strip.land[field];
      for (let slot = 0; slot < cells; slot++) {
        const i = f * cells + slot;
        if (this.#values[i] === values[slot]) continue;
        this.#values[i] = values[slot]!;
        changed.add(slot);
      }
    }
    return fresh ? 'all' : [...changed];
  }
}

/** Every copy, on every strip, of one part of one kind of standing object. One draw call. */
class StandingPool {
  readonly onStrip = new GrowingAttribute(4);
  readonly stripBase = new GrowingAttribute(2);
  readonly #geometry = new InstancedBufferGeometry();
  readonly #mesh: Mesh;

  constructor(parent: Object3D, geometry: BufferGeometry, materials: DrawMaterials) {
    this.#geometry.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) this.#geometry.setAttribute(name, attribute);
    this.#mesh = addToStrip(parent, this.#geometry, materials);
  }

  begin(): void {
    this.onStrip.begin();
    this.stripBase.begin();
  }

  end(): void {
    this.onStrip.end(this.#geometry, 'onStrip');
    this.stripBase.end(this.#geometry, 'stripBase');
    this.#geometry.instanceCount = this.onStrip.count;
    this.#mesh.visible = this.onStrip.count > 0;
  }
}
