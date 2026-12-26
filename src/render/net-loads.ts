/** What falls off the land, and what lies in the nets under the return run until a hoist fetches it. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { BAY } from '../models/measures.ts';
import { NET } from '../models/parts/shed-measures.ts';
import { hasModel } from '../models/registry.ts';
import { MOUNTAINS, THINGS, TICKS_PER_SECOND, nextRandom, pieceStart } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip, Thing, ThingFell, ThingHoisted } from '../sim/index.ts';
import { fallLasts, fallPose } from '../techart/effects/index.ts';
import type { Fall } from '../techart/effects/index.ts';
import { materialFor } from '../techart/materials.ts';
import { baysOf } from './bays.ts';
import { InstancePool, PLAIN_LOOK } from './instance-pool.ts';
import { stripWidth } from './land.ts';
import { pointsOf } from './route.ts';
import { pickVariety } from './varieties.ts';
import { SHED } from './works.ts';

/** The height at which things lie in the nets under a strip. Their posts stand on the cellar's floor, which is measured from the stage. */
export function netFloor({ path }: DeepReadonly<Strip>): number {
  return pointsOf(path)[pieceStart(path, 'stage')!]!.y + SHED.cellar + NET.floor;
}
/** Metres below the stage that the sun reaches. */
const SUNLIT = 1.5;
/** Of each kind in each net, no more than these are drawn. */
const MOST = 6;

/** The things of one kind in one net. */
export type Net = Pick<ThingHoisted, 'strip' | 'thing' | 'bay'>;

const keyOf = ({ strip, thing, bay }: Net) => `${strip}/${thing}/${bay}`;

export interface Lying {
  geometry: BufferGeometry;
  at: Matrix4;
  /** The tick from which it lies there. Before that it is still in the air. */
  since: number;
}

/** One of the things of the land, anywhere but on it. */
type Loose = Readonly<Pick<Lying, 'geometry' | 'at'>>;

const UP = new Vector3(0, 1, 0);
const place = new Vector3(), size = new Vector3(), turned = new Quaternion();

/** Where something comes down that falls into a net, if it stayed upright. `x` and `z` are where it fell from. */
export function overNet(strip: DeepReadonly<Strip>, bay: number, x: number, z: number, turn: number, scale: number, out: Matrix4): Matrix4 {
  const { matrix } = baysOf(strip).find(({ run, bay: number }) => run === 'return' && number === bay)!;
  place.setFromMatrixPosition(matrix);
  const aside = Math.max(-BAY / 3, Math.min(BAY / 3, x - place.x));
  return out.compose(place.set(place.x + aside, netFloor(strip), z), turned.setFromAxisAngle(UP, turn), size.setScalar(scale));
}

export class NetLoads {
  readonly #parent: Object3D;
  /** Variety as numbered by modelsOf(). */
  readonly #shapeOf: (thing: Thing, variety: number) => BufferGeometry;
  readonly #loads = new Map<string, Lying[]>();
  readonly #pools = new Map<BufferGeometry, InstancePool>();
  /** How many of what lies in each net are no longer the game's, but wait for a cart. */
  readonly #kept = new Map<string, number>();
  #strips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D, shapeOf: (thing: Thing, variety: number) => BufferGeometry) {
    this.#parent = parent;
    this.#shapeOf = shapeOf;
  }

  /** Tell it of every fall into a net, so that a thing stays lying the way it came down. */
  catch({ strip, thing, at }: Readonly<ThingFell>, fall: Fall): void {
    this.#loadOf({ strip, thing, bay: at }).push(settled(fall));
  }

  /** Lets one more thing lie there than the game counts, until a cart comes for it. */
  keep(net: Net): void {
    const key = keyOf(net);
    this.#kept.set(key, (this.#kept.get(key) ?? 0) + 1);
  }

  /** Nobody comes for it after all. */
  letGo(net: Net): void {
    const key = keyOf(net);
    const kept = (this.#kept.get(key) ?? 0) - 1;
    if (kept > 0) this.#kept.set(key, kept);
    else this.#kept.delete(key);
  }

  /** Hands over what has lain there longest and was kept. Null while it is still in the air. */
  take(net: Net, now: number): Lying | null {
    const load = this.#loadOf(net);
    if (!load[0] || load[0].since > now) return null;
    this.letGo(net);
    return load.shift()!;
  }

  /** `carried` is on its way out of the nets, and `falling` on its way there or somewhere else. */
  sync(strips: ReadonlyState['strips'], now: number, carried: Iterable<Loose> = [], falling: Iterable<Loose> = []): void {
    if (strips !== this.#strips) {
      this.#loads.clear();
      this.#kept.clear();
    }
    this.#strips = strips;
    for (const pool of this.#pools.values()) pool.begin();
    // Without a net they would hang in the air.
    for (const strip of hasModel('net') ? strips : []) {
      for (const thing of THINGS) {
        for (const [bay, lying] of strip.nets[thing].entries()) {
          const count = lying + (this.#kept.get(keyOf({ strip: strip.id, thing, bay })) ?? 0);
          if (count > 0) this.#show(strip, thing, bay, count, now);
        }
      }
    }
    for (const { geometry, at } of carried) this.#poolOf(geometry).add(at, PLAIN_LOOK, false);
    const { path } = strips[0]!;
    const dark = pointsOf(path)[pieceStart(path, 'stage')!]!.y - SUNLIT;
    for (const { geometry, at } of falling) this.#poolOf(geometry).add(at, PLAIN_LOOK, at.elements[13]! > dark);
    for (const pool of this.#pools.values()) pool.end();
  }

  #show(strip: DeepReadonly<Strip>, thing: Thing, bay: number, count: number, now: number): void {
    const load = this.#loadOf({ strip: strip.id, thing, bay });
    // What has lain there longest is fetched first.
    load.splice(0, load.length - Math.min(count, MOST));
    while (load.length < Math.min(count, MOST)) load.push(this.#madeUp(strip, thing, bay, load.length));
    for (const { geometry, at, since } of load) if (now >= since) this.#poolOf(geometry).add(at, PLAIN_LOOK, false);
  }

  #poolOf(geometry: BufferGeometry): InstancePool {
    let pool = this.#pools.get(geometry);
    if (!pool) {
      this.#pools.set(geometry, (pool = new InstancePool(this.#parent, geometry, materialFor('solid').surface)));
      pool.name = 'falling, or in the nets';
      pool.begin();
    }
    return pool;
  }

  /** For what fell before anyone looked, as in a loaded game. */
  #madeUp(strip: DeepReadonly<Strip>, thing: Thing, bay: number, number: number): Lying {
    const random = { random: (bay * 7 + number) * THINGS.length + THINGS.indexOf(thing) + 1 };
    const near = () => nextRandom(random) - 0.5;
    const middle = place.setFromMatrixPosition(baysOf(strip).find(({ run, bay: at }) => run === 'return' && at === bay)!.matrix).x;
    const to = overNet(strip, bay, middle + near() * BAY, strip.path.z + near() * (stripWidth(strip.id) - 2), near() * 6, 0.9 + nextRandom(random) * 0.2, new Matrix4());
    // Nets have no neighbours, so nothing is ruled out there but a church from the mountains.
    const geometry = this.#shapeOf(thing, pickVariety(thing, nextRandom(random), () => -1, strip.id !== MOUNTAINS));
    return settled({ geometry, from: to, to, onto: 'net', at: -Infinity, seed: nextRandom(random) * 1000 });
  }

  #loadOf(net: Net): Lying[] {
    const key = keyOf(net);
    let load = this.#loads.get(key);
    if (!load) this.#loads.set(key, (load = []));
    return load;
  }
}

/** How a fall ends, for what stays lying there. */
function settled(fall: Fall): Lying {
  const lasts = fallLasts(fall);
  const at = new Matrix4();
  fallPose(fall, lasts - 1e-6, at);
  return { geometry: fall.geometry, at, since: (fall.at + lasts) * TICKS_PER_SECOND };
}
