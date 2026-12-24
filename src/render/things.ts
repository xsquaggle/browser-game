import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { getModel, varietiesOf } from '../models/registry.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND, cellCount, nextRandom } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { MaterialKey } from '../techart/materials.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { addToStrip, groundHeight, isHidden, stripWidth } from './land.ts';
import { lookOf } from './looks.ts';
import type { Moment } from './motion.ts';
import { NearSections } from './near-sections.ts';
import type { StripPlacement } from './strip-placement.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** How each kind of thing arrives and stands. The numbers of `comes` are those of thingLife.z. */
const KINDS = [
  { field: 'tree', sets: 'treeSetAt', comes: 0, lane: 1, turn: Math.PI, flip: false, maker: 'planter' },
  // Houses and sheep keep their good side towards the windows.
  { field: 'house', sets: 'houseSetAt', comes: 1, lane: 0, turn: 0.35, flip: false, maker: 'village-press' },
  { field: 'sheep', sets: 'sheepSetAt', comes: 2, lane: 4, turn: 0.6, flip: true, maker: 'shepherd' },
] as const;

/** Things stand in lanes along the strip, laid out so that neighbouring cells never touch. */
const LANES = 5;
/** Seconds that a thing takes to go. Matches the shader. */
const GOING = 0.22;
const LONG_AGO = -1e3;
const NEVER = 1e6;
/** More ticks than this between two frames is a jump in time, and nothing plays its entrance. */
const JUMP = 5;

/** Remembers when each thing on a strip came up, so that it can be shown arriving and going. */
class Arrivals {
  readonly path: ReadonlyStrip['path'];
  readonly was: Uint8Array;
  /** The tick on which it came up, for each cell and kind. */
  readonly born: Float64Array;
  /** The tick on which it went. */
  readonly gone: Float64Array;

  constructor(strip: ReadonlyStrip) {
    this.path = strip.path;
    const size = cellCount(strip) * KINDS.length;
    this.was = new Uint8Array(size);
    this.born = new Float64Array(size).fill(-Infinity);
    this.gone = new Float64Array(size).fill(-Infinity);
  }
}

/** Draws whatever stands on the land: every tree, house and sheep. */
export class Things {
  readonly #parent: Object3D;
  readonly #placement: StripPlacement;
  readonly #near = new NearSections();
  readonly #pools = new Map<string, ThingPool[]>();
  readonly #arrivals: Arrivals[] = [];
  readonly #clock: { value: number };
  /** The tick at which thingClock reads zero. Moved up now and then, so that it stays exact. */
  #clockStart = 0;
  /** Until this tick something is on its way out, and has to be cleared away after. */
  #goingUntil = -Infinity;

  constructor(parent: Object3D, placement: StripPlacement) {
    this.#parent = parent;
    this.#placement = placement;
    this.#clock = placement.things.uniforms['thingClock'] as { value: number };
  }

  /** `stirred` is true if any land has changed since the last call. */
  sync(strips: ReadonlyState['strips'], eye: { x: number; y: number; z: number }, moment: Moment, stirred: boolean): void {
    this.#clock.value = (moment.now - this.#clockStart) / TICKS_PER_SECOND;
    if (stirred) this.#notice(strips, moment);
    const cleared = moment.now > this.#goingUntil && this.#goingUntil > -Infinity;
    if (cleared) this.#goingUntil = -Infinity;
    if (this.#near.update(strips, eye) || stirred || cleared) this.#fill(strips, moment.now);
  }

  /** Compares the land with how it was, and notes what has come up and what has gone. */
  #notice(strips: ReadonlyState['strips'], { now, passed }: Moment): void {
    this.#arrivals.length = strips.length;
    for (const [index, strip] of strips.entries()) {
      let arrivals = this.#arrivals[index];
      const fresh = arrivals?.path !== strip.path;
      if (!arrivals || fresh) arrivals = this.#arrivals[index] = new Arrivals(strip);
      const quiet = fresh || passed > JUMP;
      for (const [k, kind] of KINDS.entries()) {
        const values = strip.land[kind.field];
        const wait = strip.moved > 0 ? touchOf(kind.maker) / strip.moved : 0;
        for (let slot = 0; slot < values.length; slot++) {
          const i = slot * KINDS.length + k;
          const is = values[slot] === 0 ? 0 : 1;
          if (is === arrivals.was[i]) continue;
          arrivals.was[i] = is;
          if (is) arrivals.born[i] = quiet ? -Infinity : now + wait;
          else if (!quiet && !isHidden(strip, slot)) {
            arrivals.gone[i] = now;
            this.#goingUntil = now + GOING * TICKS_PER_SECOND;
          }
        }
      }
    }
  }

  #fill(strips: ReadonlyState['strips'], now: number): void {
    this.#clockStart = now;
    this.#clock.value = 0;
    this.#near.beginCount(strips);
    for (const pools of this.#pools.values()) for (const pool of pools) pool.begin();
    for (const [index, strip] of strips.entries()) this.#fillStrip(index, strip, now);
    for (const pools of this.#pools.values()) for (const pool of pools) pool.end();
  }

  #fillStrip(index: number, strip: ReadonlyStrip, now: number): void {
    const { land, path } = strip;
    const cells = cellCount(strip);
    const { born, gone } = this.#arrivals[index]!;
    const lane = (stripWidth(strip.id) - 1) / LANES;
    for (let slot = 0; slot < cells; slot++) {
      if (isHidden(strip, slot)) continue;
      const inSection = slot % CELLS_PER_SECTION;
      const mirrored = land.seed[slot - inSection]! % 2 === 0 ? 1 : -1;
      for (const [k, kind] of KINDS.entries()) {
        const i = slot * KINDS.length + k;
        const stands = land[kind.field][slot] !== 0;
        const wentAt = (gone[i]! - now) / TICKS_PER_SECOND;
        if (!stands && wentAt <= -GOING) continue;

        // Everything random about a thing follows from its cell's seed, so that it looks the
        // same on every frame and after loading a save.
        const random = { random: land.seed[slot]! * 8 + k };
        const into = 0.25 + nextRandom(random) * 0.5;
        const drift = (nextRandom(random) - 0.5) * lane * 0.5;
        const across = mirrored * (((inSection * 2 + kind.lane) % LANES) - (LANES - 1) / 2) * lane + drift;
        const half = kind.flip && nextRandom(random) < 0.5 ? Math.PI : 0;
        const turn = half + (nextRandom(random) * 2 - 1) * kind.turn;
        const scale = 0.9 + nextRandom(random) * 0.2;
        const variety = nextRandom(random);
        const tone = nextRandom(random);
        const rise = groundHeight(strip, slot) * into + groundHeight(strip, slot + 1) * (1 - into);

        const pools = this.#poolsOf(kind.field);
        const pool = pools[Math.floor(variety * pools.length)]!;
        const shape = this.#near.isNear(index, slot) ? pool.near : pool.far;
        shape.onStrip.push(slot - into, path.z + across, turn, scale);
        shape.stripBase.push(index, rise);
        shape.thingLife.push(
          Math.max(LONG_AGO, (born[i]! - now) / TICKS_PER_SECOND),
          stands ? Math.max(LONG_AGO, (land[kind.sets][slot]! - now) / TICKS_PER_SECOND) : LONG_AGO,
          kind.comes,
          stands ? NEVER : wentAt,
        );
        shape.instanceLook.push(0, land.snow[slot] === 0 ? 0 : 1, 0, tone);
        this.#near.count(index, slot);
      }
    }
  }

  #poolsOf(kind: string): ThingPool[] {
    let pools = this.#pools.get(kind);
    if (!pools) {
      pools = varietiesOf(lookOf(kind).model).map((id) => new ThingPool(this.#parent, id, this.#placement));
      this.#pools.set(kind, pools);
      for (const pool of pools) pool.begin();
    }
    return pools;
  }
}

/** The fraction of a cell at which the maker's tool touches the land, or 0 while it has no entry. */
function touchOf(maker: string): number {
  return manifest.some((entry) => entry.id === maker) ? lookOf(maker).strikeAt : 0;
}

/** Every copy of one scenery model, on all strips. Two draw calls and one for the shadows. */
class ThingPool {
  readonly near: ThingShape;
  readonly far: ThingShape;

  constructor(parent: Object3D, modelId: string, placement: StripPlacement) {
    const model = getModel(modelId);
    if (model.class !== 'scenery') throw new Error(`Model "${modelId}" stands on the land, so it must be scenery`);
    const [part] = model.parts;
    this.near = new ThingShape(parent, part.geometry, part.material, placement);
    this.far = new ThingShape(parent, model.far, part.material, placement);
    this.near.mesh.castShadow = false;

    // The far mesh also holds the near copies, after its own, and shows them only to the sun.
    const { mesh, geometry } = this.far;
    mesh.onBeforeShadow = () => {
      geometry.instanceCount = this.far.onStrip.count;
    };
    mesh.onAfterShadow = () => {
      geometry.instanceCount = this.far.shown;
    };
  }

  begin(): void {
    this.near.begin();
    this.far.begin();
  }

  end(): void {
    this.near.end();
    this.far.end(this.near);
  }
}

class ThingShape {
  readonly geometry = new InstancedBufferGeometry();
  readonly mesh: Mesh;
  readonly onStrip = new GrowingAttribute('onStrip', 4);
  readonly stripBase = new GrowingAttribute('stripBase', 2);
  readonly thingLife = new GrowingAttribute('thingLife', 4);
  readonly instanceLook = new GrowingAttribute('instanceLook', 4);
  /** How many copies are drawn on screen, not counting those that only cast a shadow. */
  shown = 0;

  constructor(parent: Object3D, shape: BufferGeometry, material: MaterialKey, placement: StripPlacement) {
    // The buffers of this geometry are freed when they grow, so it needs a copy of its own.
    const own = shape.clone();
    this.geometry.setIndex(own.index);
    for (const [name, attribute] of Object.entries(own.attributes)) this.geometry.setAttribute(name, attribute);
    this.mesh = addToStrip(parent, this.geometry, materialFor(material, placement.things));
  }

  begin(): void {
    for (const attribute of this.#attributes()) attribute.begin();
  }

  end(shadowsOf?: ThingShape): void {
    this.shown = this.onStrip.count;
    const others = shadowsOf ? shadowsOf.#attributes() : null;
    for (const [i, attribute] of this.#attributes().entries()) {
      if (others) attribute.append(others[i]!);
      attribute.end(this.geometry);
    }
    this.geometry.instanceCount = this.shown;
    this.mesh.visible = this.onStrip.count > 0;
  }

  #attributes(): GrowingAttribute[] {
    return [this.onStrip, this.stripBase, this.thingLife, this.instanceLook];
  }
}
