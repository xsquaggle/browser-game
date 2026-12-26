/**
 * The station on the land, as far as it has been built. Its parts are models of their own,
 * station-1 to station-6, and stand where they belong, so they are only put on top of each other.
 */
import type { Object3D } from 'three';
import { join } from '../models/kit.ts';
import { getModel, hasModel } from '../models/registry.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { StripPlacement } from './strip-placement.ts';
import { ThingShape } from './things.ts';

const modelOf = (part: number) => `station-${part}`;

/** Nothing of it is higher, so all parts duck under a tool alike. */
const HEIGHT = 3.45;
/** Seconds after which the newest part stands like the others. */
const RISES = 1.2;
/** The platform is laid cell by cell, and each slab comes so many seconds after the one before. */
const SLAB = 0.07;

/** Numbers of thingLife.z, see strip-placement.ts. */
const COMES_UP = 4;
const STANDS = 3;
const LONG_AGO = -1e3;
const NEVER = 1e6;

export class Station {
  readonly #parent: Object3D;
  readonly #placement: StripPlacement;
  /** What is drawn, by the parts that are in it. */
  readonly #shapes = new Map<string, ThingShape>();
  #parts = 0;
  /** The tick on which the newest part unfolds. */
  #built = -Infinity;

  constructor(parent: Object3D, placement: StripPlacement) {
    this.#parent = parent;
    this.#placement = placement;
  }

  /** Call when any land has changed. A new part unfolds at tick `at`, or at once if `quiet`: another game, or time has jumped. */
  notice({ land }: DeepReadonly<Strip>, at: number, quiet: boolean): void {
    const parts = Math.max(0, ...land.station);
    if (parts === this.#parts) return;
    this.#built = quiet || parts < this.#parts ? -Infinity : at;
    this.#parts = parts;
  }

  /** Lays out all of it anew. The clock of the things reads zero `now`. */
  fill(row: number, strip: DeepReadonly<Strip>, now: number): void {
    const first = strip.land.station.findIndex((parts) => parts !== 0);
    const age = (now - this.#built) / TICKS_PER_SECOND;
    const parts = first < 0 ? 0 : this.#parts;
    const standing = age > RISES ? parts : parts - 1;
    const wanted = new Set<string>();

    const draw = (from: number, to: number, place: (shape: ThingShape) => void) => {
      const ids = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => modelOf(from + i)).filter(hasModel);
      if (ids.length === 0) return;
      const key = ids.join();
      wanted.add(key);
      let shape = this.#shapes.get(key);
      if (!shape) {
        shape = new ThingShape(this.#parent, key, join(...ids.map((id) => getModel(id).parts[0]!.geometry)), 'solid', this.#placement);
        this.#shapes.set(key, shape);
      }
      shape.begin();
      place(shape);
      shape.end();
    };
    // The land counts backwards along the strip: a point `into` its cell lies at the slot less that.
    const stand = (shape: ThingShape, at: number, height: number, born: number, comes: number) => {
      shape.onStrip.push(at, strip.path.z, 0, 1);
      shape.stripBase.push(row, 0, height);
      shape.thingLife.push(born, LONG_AGO, comes, NEVER);
      shape.thingWay.push(0, 0, 0, 0);
      shape.instanceLook.push(0, strip.land.snow[first] === 0 ? 0 : 1, 0, 0.5);
    };

    if (parts > 0) {
      draw(1, 1, (shape) => {
        for (let i = 0; i < CELLS_PER_SECTION; i++) {
          stand(shape, first + i - 0.5, 0.2, standing < 1 ? -age + (CELLS_PER_SECTION - 1 - i) * SLAB : LONG_AGO, standing < 1 ? COMES_UP : STANDS);
        }
      });
    }
    const middle = first + CELLS_PER_SECTION / 2 - 1;
    draw(2, standing, (shape) => stand(shape, middle, HEIGHT, LONG_AGO, STANDS));
    if (parts > 1 && standing < parts) draw(parts, parts, (shape) => stand(shape, middle, HEIGHT, -age, COMES_UP));

    for (const [key, shape] of this.#shapes) {
      if (wanted.has(key)) continue;
      shape.dispose();
      this.#shapes.delete(key);
    }
  }
}
