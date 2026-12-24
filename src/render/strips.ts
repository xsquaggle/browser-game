import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
} from 'three';
import type { Object3D } from 'three';
import { getModel } from '../models/registry.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, cellCount, nextRandom, placeOf } from '../sim/index.ts';
import type { DeepReadonly, LandField, ReadonlyState, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import { lookOf } from './looks.ts';
import { restMatrices } from './model-batch.ts';
import { StripPlacement } from './strip-placement.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres across the strip. */
export const STRIP_WIDTH = 4;
/** Metres that a cell with `ground` 100 rises. */
const GROUND_HEIGHT = 1.2;
const THICKNESS = 0.15;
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
        const rise = groundHeight(strip, slot) * into + groundHeight(strip, slot + 1) * (1 - into);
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

/**
 * While a strip is open its last cell runs into the roll on its way to being wiped, so
 * nothing that stands on it is drawn.
 */
function isHidden(strip: ReadonlyStrip, slot: number): boolean {
  return !strip.joined && placeOf(strip, slot) >= cellCount(strip) - 1;
}

/** Height at the front edge of a cell, halfway to the next one, so that neighbours join. */
function groundHeight(strip: ReadonlyStrip, slot: number): number {
  const cells = cellCount(strip);
  const here = strip.land.ground[slot % cells]!;
  // Slots count backwards along the strip: the slot below lies one place ahead.
  const ahead = strip.land.ground[(slot - 1 + cells) % cells]!;
  return ((here + ahead) / 200) * GROUND_HEIGHT;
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

const VERTICES_PER_CELL = 24;

/**
 * PLACEHOLDER surface: a flat-shaded block per cell. The strip attributes, the
 * one-mesh-for-all-strips layout and the rewriting of changed cells only are meant to
 * stay. The shape and color are not.
 */
class Ground {
  readonly #geometry = new BufferGeometry();
  readonly #bare = [new Color('#7b6f63'), new Color('#85796c')] as const;
  readonly #grass = [new Color('#8f9a86'), new Color('#99a48f')] as const;
  /** Vertex at which each strip begins. */
  #starts: number[] = [];

  constructor(parent: Object3D, placement: StripPlacement) {
    addToStrip(parent, this.#geometry, materialFor('solid', placement));
  }

  rebuild(strips: readonly ReadonlyStrip[]): void {
    let vertices = 0;
    this.#starts = strips.map((strip) => {
      const start = vertices;
      vertices += cellCount(strip) * VERTICES_PER_CELL;
      return start;
    });
    // Three.js cannot resize a buffer. Disposing frees the old ones.
    this.#geometry.dispose();
    for (const [name, size] of Object.entries({ position: 3, normal: 3, color: 3, onStrip: 4, stripBase: 2 })) {
      const attribute = new BufferAttribute(new Float32Array(vertices * size), size);
      this.#geometry.setAttribute(name, attribute.setUsage(DynamicDrawUsage));
    }
    for (const [index, strip] of strips.entries()) {
      for (let slot = 0; slot < cellCount(strip); slot++) this.#write(index, strip, slot);
    }
  }

  update(strips: readonly ReadonlyStrip[], changes: readonly (readonly number[])[]): void {
    const attributes = Object.values(this.#geometry.attributes) as BufferAttribute[];
    for (const attribute of attributes) attribute.clearUpdateRanges();
    for (const [index, strip] of strips.entries()) {
      const cells = cellCount(strip);
      // Heights are shared with the neighbours, so those change shape too.
      const slots = new Set(changes[index]!.flatMap((slot) => [(slot + cells - 1) % cells, slot, (slot + 1) % cells]));
      for (const slot of slots) {
        this.#write(index, strip, slot);
        const first = this.#starts[index]! + slot * VERTICES_PER_CELL;
        for (const attribute of attributes) {
          attribute.addUpdateRange(first * attribute.itemSize, VERTICES_PER_CELL * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    }
  }

  #write(index: number, strip: ReadonlyStrip, slot: number): void {
    const { position, normal, color, onStrip, stripBase } = this.#geometry.attributes as Record<string, BufferAttribute>;
    const shades = strip.land.grass[slot]! > 0 ? this.#grass : this.#bare;
    const { r, g, b } = shades[Math.floor(slot / CELLS_PER_SECTION) % 2]!;
    let v = this.#starts[index]! + slot * VERTICES_PER_CELL;
    const vertex = (into: number, height: number, side: number) => {
      position!.setXYZ(v, 0, height, side);
      normal!.setXYZ(v, 0, 1, 0);
      color!.setXYZ(v, r, g, b);
      onStrip!.setXYZW(v, slot - into, strip.path.z, 0, 1);
      stripBase!.setXY(v, index, 0);
      v += 1;
    };
    const quad = (rearA: number, frontA: number, sideA: number, rearB: number, frontB: number, sideB: number) => {
      vertex(0, rearA, sideA);
      vertex(1, frontA, sideA);
      vertex(1, frontB, sideB);
      vertex(0, rearA, sideA);
      vertex(1, frontB, sideB);
      vertex(0, rearB, sideB);
    };
    const front = groundHeight(strip, slot);
    const rear = groundHeight(strip, slot + 1);
    const half = STRIP_WIDTH / 2;
    const under = -THICKNESS;
    quad(rear, front, half, rear, front, -half);
    quad(under, under, -half, under, under, half);
    quad(under, under, half, rear, front, half);
    quad(rear, front, -half, under, under, -half);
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

/** An instance attribute refilled from scratch, which doubles in size when it is full. */
class GrowingAttribute {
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

function addToStrip(parent: Object3D, geometry: BufferGeometry, { surface, shadow }: DrawMaterials): Mesh {
  const mesh = new Mesh(geometry, surface);
  if (shadow) mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  // The shader decides where this is, so three.js cannot know whether it is in view.
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
