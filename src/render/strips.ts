import type { Object3D } from 'three';
import { LAND_FIELDS, cellCount } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, SimEvent, Strip } from '../sim/index.ts';
import type { Falling } from '../techart/effects/index.ts';
import { Ground } from './ground.ts';
import { Headroom } from './headroom.ts';
import type { Tops } from './fittings.ts';
import type { Moment, Spot, Spots } from './motion.ts';
import type { Quality } from './quality.ts';
import { NO_STAGING } from './staging.ts';
import type { Staging } from './staging.ts';
import { StripPlacement } from './strip-placement.ts';
import { Things } from './things.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** One of the pegs that the sections of a strip count through. */
export interface MarkedPeg {
  strip: string;
  peg: number;
}

/** Draws every strip and all that stands on it. Reads the land once per tick. */
export class Strips implements Spots, Tops {
  /** Tell it about every machine after sync(), so that things duck under the tools. */
  readonly headroom = new Headroom();
  readonly #placement = new StripPlacement(this.headroom.texture);
  readonly #ground: Ground;
  readonly #things: Things;
  readonly #drawn: DrawnLand[] = [];
  #drawnTick = -1;
  #drawnStrips: ReadonlyState['strips'] | null = null;

  /** `falling` shows the things that come off a strip. */
  constructor(parent: Object3D, falling: Falling) {
    this.#ground = new Ground(parent, this.#placement);
    this.#things = new Things(parent, this.#placement, falling);
  }

  setQuality(quality: Quality): void {
    this.#ground.setQuality(quality);
    this.#things.setQuality(quality);
  }

  /** Makes the pools for what does not stand there yet. */
  prepare(): void {
    this.#things.prepare();
  }

  /**
   * `eye` is where the camera is. Land near it, and all that stands there, is drawn in full. The
   * land that `marked` stands for lights up. `events` are what has happened since the last call, and
   * `staging` is what a scene wants to look otherwise.
   */
  sync(state: ReadonlyState, alpha: number, moment: Moment, eye: { x: number; y: number; z: number }, marked: MarkedPeg | null, events: readonly SimEvent[], { routes = [], stationIn = 0 }: Staging = NO_STAGING): void {
    const { strips } = state;
    for (const [index, strip] of strips.entries()) {
      this.#placement.sync(index, strip, alpha, marked?.strip === strip.id ? marked.peg : null, routes[index]);
    }
    const stirred = this.#syncGround(state);
    this.#ground.raise(strips, eye, routes);
    this.#things.sync(state, alpha, eye, moment, stirred, events, routes, stationIn);
  }

  spotOf(strip: ReadonlyStrip, slot: number, machine: string): Spot | null {
    return this.#things.spotOf(strip, slot, machine);
  }

  topOf(strip: ReadonlyStrip, slot: number): number {
    return this.#things.topOf(strip, slot);
  }

  groundOf(strip: ReadonlyStrip, slot: number): number {
    return this.#things.groundOf(strip, slot);
  }

  /** Returns true if any land has changed since the last frame. */
  #syncGround({ tick, strips }: ReadonlyState): boolean {
    // Between ticks only the travel has changed, unless the player has pulled the lever of the splice or opened the
    // Undercroft: that lays a strip along another path at once. A loaded save is another object.
    const same = tick === this.#drawnTick && strips === this.#drawnStrips;
    if (same && strips.every(({ path }, index) => this.#drawn[index]?.path === path)) return false;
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

  /** The path along which it was last drawn. */
  get path(): ReadonlyStrip['path'] | null {
    return this.#path;
  }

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
