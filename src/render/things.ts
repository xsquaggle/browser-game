import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { boundsOf } from '../models/bounds.ts';
import { getModel, varietiesOf } from '../models/registry.ts';
import { CELLS_PER_SECTION, TICKS_PER_SECOND, cellCount, nextRandom } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { MaterialKey } from '../techart/materials.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { HILL_REACH, addToStrip, isHidden, landHeight, stripWidth } from './land.ts';
import { lookOf } from './looks.ts';
import type { Moment } from './motion.ts';
import { NearSections } from './near-sections.ts';
import type { Quality } from './quality.ts';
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

/** What is random about a thing: into its cell, across its lane, turn, scale, variety, tone. */
const TRAITS = 6;

/**
 * Follows from the cell's seed alone, so that a thing looks the same on every frame and after
 * loading a save.
 */
function drawTraits(traits: Float32Array, at: number, seed: number, k: number): void {
  const kind = KINDS[k]!;
  const random = { random: seed * 8 + k };
  traits[at] = 0.25 + nextRandom(random) * 0.5;
  traits[at + 1] = (nextRandom(random) - 0.5) * 0.5;
  const half = kind.flip && nextRandom(random) < 0.5 ? Math.PI : 0;
  traits[at + 2] = half + (nextRandom(random) * 2 - 1) * kind.turn;
  traits[at + 3] = 0.9 + nextRandom(random) * 0.2;
  traits[at + 4] = nextRandom(random);
  traits[at + 5] = nextRandom(random);
}

/** Remembers when each thing on a strip came up, so that it can be shown arriving and going. */
class Arrivals {
  readonly path: ReadonlyStrip['path'];
  readonly was: Uint8Array;
  /** The tick on which it came up, for each cell and kind. */
  readonly born: Float64Array;
  /** The tick on which it went. */
  readonly gone: Float64Array;
  /** How each thing stands, and the seed that this follows from. */
  readonly traits: Float32Array;
  readonly seeds: Int32Array;
  /** Height of the land under each thing, or NaN until it is needed. */
  readonly rises: Float32Array;
  /** The land that the heights were worked out from. */
  readonly #ground: Int32Array;
  readonly #seeds: Int32Array;

  constructor(strip: ReadonlyStrip) {
    this.path = strip.path;
    const size = cellCount(strip) * KINDS.length;
    this.was = new Uint8Array(size);
    this.born = new Float64Array(size).fill(-Infinity);
    this.gone = new Float64Array(size).fill(-Infinity);
    this.traits = new Float32Array(size * TRAITS);
    this.seeds = new Int32Array(size).fill(-1);
    this.rises = new Float32Array(size).fill(NaN);
    this.#ground = Int32Array.from(strip.land.ground);
    this.#seeds = Int32Array.from(strip.land.seed);
  }

  /** Forgets the heights around every cell whose hills have changed. */
  noticeGround({ land: { ground, seed } }: ReadonlyStrip): void {
    const cells = ground.length;
    for (let slot = 0; slot < cells; slot++) {
      if (ground[slot] === this.#ground[slot] && (seed[slot] === this.#seeds[slot] || ground[slot] === 0)) continue;
      this.#ground[slot] = ground[slot]!;
      this.#seeds[slot] = seed[slot]!;
      for (let near = slot - HILL_REACH - 1; near <= slot + HILL_REACH + 1; near++) {
        const i = ((near + cells) % cells) * KINDS.length;
        this.rises.fill(NaN, i, i + KINDS.length);
      }
    }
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

  setQuality({ nearDistance }: Quality): void {
    this.#near.setReach(nearDistance);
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
      else arrivals.noticeGround(strip);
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
    const { born, gone, traits, seeds, rises } = this.#arrivals[index]!;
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

        const at = i * TRAITS;
        if (seeds[i] !== land.seed[slot]) {
          seeds[i] = land.seed[slot]!;
          drawTraits(traits, at, seeds[i]!, k);
          rises[i] = NaN;
        }
        const into = traits[at]!;
        let across = (mirrored * (((inSection * 2 + kind.lane) % LANES) - (LANES - 1) / 2) + traits[at + 1]!) * lane;
        // On a hill, whatever is tall keeps to the back and the slope in front stays open.
        if (kind.field !== 'sheep' && land.ground[slot]! > 0) across = across * 0.62 - 1.0;
        if (Number.isNaN(rises[i])) rises[i] = landHeight(strip, slot - into, across);

        const pools = this.#poolsOf(kind.field);
        const pool = pools[Math.floor(traits[at + 4]! * pools.length)]!;
        const shape = this.#near.isNear(index, slot) ? pool.near : pool.far;
        shape.onStrip.push(slot - into, path.z + across, traits[at + 2]!, traits[at + 3]!);
        shape.stripBase.push(index, rises[i]!, pool.height * traits[at + 3]!);
        shape.thingLife.push(
          Math.max(LONG_AGO, (born[i]! - now) / TICKS_PER_SECOND),
          stands ? Math.max(LONG_AGO, (land[kind.sets][slot]! - now) / TICKS_PER_SECOND) : LONG_AGO,
          kind.comes,
          stands ? NEVER : wentAt,
        );
        shape.instanceLook.push(0, land.snow[slot] === 0 ? 0 : 1, 0, traits[at + 5]!);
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
  readonly height: number;

  constructor(parent: Object3D, modelId: string, placement: StripPlacement) {
    const model = getModel(modelId);
    if (model.class !== 'scenery') throw new Error(`Model "${modelId}" stands on the land, so it must be scenery`);
    const [part] = model.parts;
    this.height = boundsOf(model).max.y;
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
  readonly stripBase = new GrowingAttribute('stripBase', 3);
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
