import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage } from 'three';
import type { Object3D } from 'three';
import { STRIP_THICKNESS } from '../models/measures.ts';
import { CELLS_PER_SECTION, LAND_FIELDS, cellCount } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import { addToStrip, groundHeight, stripWidth } from './land.ts';
import type { Moment } from './motion.ts';
import { StripPlacement } from './strip-placement.ts';
import { Things } from './things.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Draws every strip and all that stands on it. Reads the land once per tick. */
export class Strips {
  readonly #placement = new StripPlacement();
  readonly #ground: Ground;
  readonly #things: Things;
  readonly #drawn: DrawnLand[] = [];
  #drawnTick = -1;
  #drawnStrips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D) {
    this.#ground = new Ground(parent, this.#placement);
    this.#things = new Things(parent, this.#placement);
  }

  /** `eye` is where the camera is. Things near it are drawn in full. */
  sync(state: ReadonlyState, alpha: number, moment: Moment, eye: { x: number; y: number; z: number }): void {
    const { strips } = state;
    for (const [index, strip] of strips.entries()) this.#placement.sync(index, strip, alpha);
    this.#things.sync(strips, eye, moment, this.#syncGround(state));
  }

  /** Returns true if any land has changed since the last frame. */
  #syncGround({ tick, strips }: ReadonlyState): boolean {
    // Between ticks only the travel has changed. A loaded save is another object.
    if (tick === this.#drawnTick && strips === this.#drawnStrips) return false;
    this.#drawnTick = tick;
    this.#drawnStrips = strips;

    // Few cells change in a tick, so find those and leave the rest as they are.
    this.#drawn.length = strips.length;
    const changes = strips.map((strip, index) => (this.#drawn[index] ??= new DrawnLand()).update(strip));
    if (changes.some((slots) => slots === 'all')) this.#ground.rebuild(strips);
    else this.#ground.update(strips, changes as number[][]);
    return strips.some((strip, i) => changes[i] === 'all' || changes[i]!.length > 0 || !strip.joined);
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
    const half = stripWidth(strip.id) / 2;
    const under = -STRIP_THICKNESS;
    quad(rear, front, half, rear, front, -half);
    quad(under, under, -half, under, under, half);
    quad(under, under, half, rear, front, half);
    quad(rear, front, -half, under, under, -half);
  }
}
