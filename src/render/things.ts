import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { boundsOf } from '../models/bounds.ts';
import { getModel } from '../models/registry.ts';
import { TICKS_PER_SECOND, cellCount } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, SimEvent, Strip, Thing } from '../sim/index.ts';
import type { Falling } from '../techart/effects/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { MaterialKey } from '../techart/materials.ts';
import { Arrivals, FELL, KINDS, SHEEP, touchOf } from './arrivals.ts';
import { drop } from './falls.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { Holes } from './holes.ts';
import { addToStrip, isHidden, landHeight, onlyCastShadow, stripWidth } from './land.ts';
import { JUMP, travelOf } from './motion.ts';
import type { Moment, Spot } from './motion.ts';
import { NearSections } from './near-sections.ts';
import { NetLoads } from './net-loads.ts';
import type { Quality } from './quality.ts';
import type { Routes } from './route.ts';
import { Station } from './station.ts';
import { walkedAfter } from './strip-placement.ts';
import type { StripPlacement } from './strip-placement.ts';
import { modelsOf } from './varieties.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Seconds in which every sheep has reached its spot, wherever that is. */
const WALK = 2;
/** Seconds that a thing takes to go. Matches the shader. */
const GOING = 0.22;
const LONG_AGO = -1e3;
const NEVER = 1e6;
/** The way of a thing that comes up where it stands. */
const STAYS = [0, 0, 0, 0] as const;

/** Draws whatever stands on the land, every tree, house and sheep, and the holes that they leave. */
export class Things {
  readonly #parent: Object3D;
  readonly #placement: StripPlacement;
  readonly #falling: Falling;
  readonly #nets: NetLoads;
  readonly #holes: Holes;
  readonly #near = new NearSections();
  /** Only the main strip has one. */
  readonly #station: Station;
  readonly #pools = new Map<string, ThingPool[]>();
  readonly #arrivals: Arrivals[] = [];
  readonly #clock: { value: number };
  /** The tick at which thingClock reads zero. Moved up now and then, so that it stays exact. */
  #clockStart = 0;
  /** Until this tick something is on its way out, and has to be cleared away after. */
  #goingUntil = -Infinity;
  /** The tick at which the next sheep on its way reaches its spot. */
  #walkingUntil = Infinity;

  /** `falling` shows what is in the air between two places on the land. */
  constructor(parent: Object3D, placement: StripPlacement, falling: Falling) {
    this.#parent = parent;
    this.#falling = falling;
    this.#nets = new NetLoads(parent, this.#shapeOf);
    this.#holes = new Holes(parent, placement);
    this.#placement = placement;
    this.#station = new Station(parent, placement);
    this.#clock = placement.things.uniforms['thingClock'] as { value: number };
  }

  setQuality({ nearDistance }: Quality): void {
    this.#near.setReach(nearDistance);
  }

  /**
   * `stirred` is true if any land has changed since the last call. `events` are what the
   * simulation has reported since then, and `routes` are for strips that a scene lays elsewhere.
   */
  sync(state: ReadonlyState, alpha: number, eye: { x: number; y: number; z: number }, moment: Moment, stirred: boolean, events: readonly SimEvent[], routes: Routes): void {
    const { strips } = state;
    this.#clock.value = (moment.now - this.#clockStart) / TICKS_PER_SECOND;
    if (stirred) {
      if (moment.passed <= JUMP) this.#drop(strips, alpha, moment, events, routes);
      this.#notice(strips, moment);
    }
    const cleared = moment.now > this.#goingUntil && this.#goingUntil > -Infinity;
    if (cleared) this.#goingUntil = -Infinity;
    const arrived = moment.now > this.#walkingUntil;
    if (this.#near.update(strips, eye, routes) || stirred || cleared || arrived) this.#fill(strips, moment.now);
    this.#nets.sync(strips, moment.now);
  }

  /** Lets whatever came off the land fall through the air. */
  #drop(strips: ReadonlyState['strips'], alpha: number, { now }: Moment, events: readonly SimEvent[], routes: Routes): void {
    for (const event of events) {
      if (event.type !== 'thing-fell') continue;
      const index = strips.findIndex(({ id }) => id === event.strip);
      const strip = strips[index], arrivals = this.#arrivals[index];
      // On a strip that was spliced in the same moment, or that a scene has laid elsewhere, nothing is where it was.
      if (!strip || arrivals?.path !== strip.path || routes[index]) continue;
      const fall = drop(event, { strip, arrivals, travel: travelOf(strip, alpha), now, shapeOf: this.#shapeOf }, this.#falling);
      if (fall && event.onto === 'net') this.#nets.catch(event, fall);
    }
  }

  /** Where a machine of this kind has to reach on a cell, or null if it sets nothing down. */
  spotOf(strip: ReadonlyStrip, slot: number, machine: string): Spot | null {
    const k = KINDS.findIndex(({ maker }) => maker === machine);
    const arrivals = this.#arrivals.find(({ path }) => path === strip.path);
    return k < 0 || !arrivals ? null : arrivals.spotOf(strip, slot, k);
  }

  /** How high the land on a cell reaches, with whatever stands there. In metres from the bare strip. */
  topOf(strip: ReadonlyStrip, slot: number): number {
    let top = this.groundOf(strip, slot);
    const arrivals = this.#arrivals.find(({ path }) => path === strip.path);
    if (!arrivals) return top;
    for (const [k, { field }] of KINDS.entries()) {
      if (strip.land[field][slot] === 0) continue;
      const { rise, scale, variety } = arrivals.stand(strip, slot, k);
      top = Math.max(top, rise + this.#poolOf(field, variety).height * scale);
    }
    return top;
  }

  /** The same without what stands there. */
  groundOf(strip: ReadonlyStrip, slot: number): number {
    const half = stripWidth(strip.id) / 2 - 1;
    return Math.max(...[-half, -half / 2, 0, half / 2, half].map((across) => landHeight(strip, slot - 0.5, across)));
  }

  /** Compares the land with how it was, and notes what has come up and what has gone. */
  #notice(strips: ReadonlyState['strips'], { now, passed }: Moment): void {
    this.#arrivals.length = strips.length;
    for (const [index, strip] of strips.entries()) {
      let arrivals = this.#arrivals[index];
      const fresh = arrivals?.path !== strip.path;
      if (!arrivals || fresh) arrivals = this.#arrivals[index] = new Arrivals(strip);
      else arrivals.noticeGround(strip);
      const quiet = fresh || passed > JUMP;
      for (const [k, kind] of KINDS.entries()) {
        const values = strip.land[kind.field];
        const wait = strip.moved > 0 ? touchOf(kind.maker) / strip.moved : 0;
        for (let slot = 0; slot < values.length; slot++) {
          const is = values[slot] !== 0;
          if (is === arrivals.stood(slot, k)) continue;
          if (is) arrivals.arrive(slot, k, quiet ? -Infinity : now + wait);
          else if (quiet || isHidden(strip, slot)) arrivals.leave(slot, k, -Infinity);
          else {
            arrivals.leave(slot, k, now);
            this.#goingUntil = now + GOING * TICKS_PER_SECOND;
          }
        }
      }
      arrivals.settle(strip);
      if (index === 0) this.#station.notice(strip, now, quiet);
    }
  }

  #fill(strips: ReadonlyState['strips'], now: number): void {
    this.#clockStart = now;
    this.#clock.value = 0;
    this.#walkingUntil = Infinity;
    this.#near.beginCount(strips);
    for (const pools of this.#pools.values()) for (const pool of pools) pool.begin();
    this.#holes.begin();
    for (const [index, strip] of strips.entries()) this.#fillStrip(index, strip, now);
    for (const pools of this.#pools.values()) for (const pool of pools) pool.end();
    if (strips[0]) this.#station.fill(0, strips[0], now);
    this.#holes.end();
  }

  #fillStrip(index: number, strip: ReadonlyStrip, now: number): void {
    const { land, path } = strip;
    const cells = cellCount(strip);
    const arrivals = this.#arrivals[index]!;
    /** Seconds from now until a tick. */
    const until = (tick: number) => Math.max(LONG_AGO, (tick - now) / TICKS_PER_SECOND);
    for (let slot = 0; slot < cells; slot++) {
      if (isHidden(strip, slot)) continue;
      const detail = this.#near.isNear(index, slot) ? 'near' : 'far';
      const fell = land.torn[slot]! - 1;
      if (fell >= 0) this.#holes.add(index, strip, slot, fell, arrivals);
      for (const [k, kind] of KINDS.entries()) {
        const { born, gone, comes } = arrivals.life(slot, k);
        const stands = land[kind.field][slot] !== 0;
        if (!stands && until(gone) <= -GOING) continue;

        const { along, across, rise, turn, scale, variety, tone } = arrivals.stand(strip, slot, k);
        const comesUp = until(born), sets = stands ? until(land[kind.sets][slot]!) : LONG_AGO, goes = stands ? NEVER : until(gone);
        const way = k === SHEEP && comes !== FELL && now - born < WALK * TICKS_PER_SECOND ? arrivals.wayOf(strip, slot) : STAYS;
        const walked = born + walkedAfter(Math.hypot(way[0], way[2])) * TICKS_PER_SECOND;
        const walks = way !== STAYS && now <= walked;
        if (walks) this.#walkingUntil = Math.min(this.#walkingUntil, walked);
        // Every sheep hangs in the sling and walks as the first of its kind. One that grazes or lies down does so on its spot.
        const pool = this.#poolOf(kind.field, walks ? 0 : variety);
        const add = ({ onStrip, stripBase, thingLife, thingWay, instanceLook }: ThingShape) => {
          onStrip.push(along, path.z + across, turn, scale);
          stripBase.push(index, rise, pool.height * scale);
          thingLife.push(comesUp, sets, comes, goes);
          thingWay.push(...way);
          instanceLook.push(0, land.snow[slot] === 0 ? 0 : 1, 0, tone);
        };
        add(pool[detail]);
        if (this.#near.isSunny(index, slot)) add(pool.shadow);
        this.#near.count(index, slot);
      }
    }
  }

  readonly #shapeOf = (kind: Thing, variety: number): BufferGeometry => this.#poolOf(kind, variety).solid;

  /** What draws a thing of a kind. */
  #poolOf(kind: Thing, variety: number): ThingPool {
    return this.#poolsOf(kind)[variety]!;
  }

  #poolsOf(kind: Thing): ThingPool[] {
    let pools = this.#pools.get(kind);
    if (!pools) {
      pools = modelsOf(kind).map((id) => new ThingPool(this.#parent, id, this.#placement));
      this.#pools.set(kind, pools);
      for (const pool of pools) pool.begin();
    }
    return pools;
  }
}

/** Every copy of one scenery model, on all strips. Two draw calls and one for the shadows. */
class ThingPool {
  readonly near: ThingShape;
  readonly far: ThingShape;
  /** Those in the sun once more, seen by nothing but the sun. Even a near thing casts the shadow of its far shape. */
  readonly shadow: ThingShape;
  readonly height: number;
  /** The shape for a copy that has left the strip. */
  readonly solid: BufferGeometry;

  constructor(parent: Object3D, modelId: string, placement: StripPlacement) {
    const model = getModel(modelId);
    if (model.class !== 'scenery') throw new Error(`Model "${modelId}" stands on the land, so it must be scenery`);
    const [part] = model.parts;
    this.height = boundsOf(model).max.y;
    this.solid = part.geometry;
    this.near = new ThingShape(parent, modelId, part.geometry, part.material, placement);
    this.far = new ThingShape(parent, modelId, model.far, part.material, placement);
    this.shadow = new ThingShape(parent, modelId, model.far, part.material, placement, true);
  }

  begin(): void {
    for (const shape of [this.near, this.far, this.shadow]) shape.begin();
  }

  end(): void {
    for (const shape of [this.near, this.far, this.shadow]) shape.end();
  }
}

/** Copies of one shape on the strips, each with its own place and life. */
export class ThingShape {
  readonly geometry = new InstancedBufferGeometry();
  readonly mesh: Mesh;
  readonly onStrip = new GrowingAttribute('onStrip', 4);
  readonly stripBase = new GrowingAttribute('stripBase', 3);
  readonly thingLife = new GrowingAttribute('thingLife', 4);
  readonly thingWay = new GrowingAttribute('thingWay', 4);
  readonly instanceLook = new GrowingAttribute('instanceLook', 4);

  constructor(parent: Object3D, name: string, shape: BufferGeometry, material: MaterialKey, placement: StripPlacement, onlyShadow = false) {
    // The buffers of this geometry are freed when they grow, so it needs a copy of its own.
    const own = shape.clone();
    this.geometry.setIndex(own.index);
    for (const [name, attribute] of Object.entries(own.attributes)) this.geometry.setAttribute(name, attribute);
    this.mesh = addToStrip(parent, name, this.geometry, materialFor(material, placement.things), onlyShadow);
    if (onlyShadow) onlyCastShadow(this.mesh, this.geometry, () => this.onStrip.count);
  }

  begin(): void {
    for (const attribute of this.#attributes()) attribute.begin();
  }

  end(): void {
    for (const attribute of this.#attributes()) attribute.end(this.geometry);
    if (!this.mesh.castShadow) this.geometry.instanceCount = this.onStrip.count;
    this.mesh.visible = this.onStrip.count > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }

  #attributes(): GrowingAttribute[] {
    return [this.onStrip, this.stripBase, this.thingLife, this.thingWay, this.instanceLook];
  }
}
