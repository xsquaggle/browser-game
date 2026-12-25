/** What lies in the nets under the return run, until a hoist fetches it. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { BAY } from '../models/measures.ts';
import { NET } from '../models/parts/shed-measures.ts';
import { hasModel } from '../models/registry.ts';
import { MOUNTAINS, THINGS, TICKS_PER_SECOND, nextRandom, pieceStart } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip, Thing, ThingFell } from '../sim/index.ts';
import { fallLasts, fallPose } from '../techart/effects/index.ts';
import type { Fall } from '../techart/effects/index.ts';
import { materialFor } from '../techart/materials.ts';
import { baysOf } from './bays.ts';
import { InstancePool } from './instance-pool.ts';
import { stripWidth } from './land.ts';
import { pointsOf } from './route.ts';
import { pickVariety } from './varieties.ts';
import { SHED } from './works.ts';

/** The height at which things lie in the nets under a strip. Their posts stand on the cellar's floor, which is measured from the stage. */
export function netFloor({ path }: DeepReadonly<Strip>): number {
  return pointsOf(path)[pieceStart(path, 'stage')!]!.y + SHED.cellar + NET.floor;
}
/** Of each kind in each net, no more than these are drawn. */
const MOST = 4;

interface Lying {
  geometry: BufferGeometry;
  at: Matrix4;
  /** The tick from which it lies there. Before that it is still in the air. */
  since: number;
}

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
  #strips: ReadonlyState['strips'] | null = null;

  constructor(parent: Object3D, shapeOf: (thing: Thing, variety: number) => BufferGeometry) {
    this.#parent = parent;
    this.#shapeOf = shapeOf;
  }

  /** Tell it of every fall into a net, so that a thing stays lying the way it came down. */
  catch({ strip, thing, at }: Readonly<ThingFell>, fall: Fall): void {
    this.#loadOf(strip, thing, at).push(settled(fall));
  }

  sync(strips: ReadonlyState['strips'], now: number): void {
    if (strips !== this.#strips) this.#loads.clear();
    this.#strips = strips;
    // Without a net they would hang in the air.
    if (!hasModel('net')) return;
    for (const pool of this.#pools.values()) pool.begin();
    for (const strip of strips) {
      for (const thing of THINGS) {
        for (const [bay, count] of strip.nets[thing].entries()) if (count > 0) this.#show(strip, thing, bay, count, now);
      }
    }
    for (const pool of this.#pools.values()) pool.end();
  }

  #show(strip: DeepReadonly<Strip>, thing: Thing, bay: number, count: number, now: number): void {
    const load = this.#loadOf(strip.id, thing, bay);
    // What has lain there longest is fetched first.
    load.splice(0, load.length - Math.min(count, MOST));
    while (load.length < Math.min(count, MOST)) load.push(this.#madeUp(strip, thing, bay, load.length));
    for (const { geometry, at, since } of load) {
      if (now < since) continue;
      let pool = this.#pools.get(geometry);
      if (!pool) {
        this.#pools.set(geometry, (pool = new InstancePool(this.#parent, geometry, materialFor('solid').surface, false)));
        pool.name = 'in the nets';
        pool.begin();
      }
      pool.add(at);
    }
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

  #loadOf(strip: string, thing: Thing, bay: number): Lying[] {
    const key = `${strip}/${thing}/${bay}`;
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
