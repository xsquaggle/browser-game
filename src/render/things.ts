import { InstancedBufferGeometry } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { manifest } from '../content/manifest.ts';
import { boundsOf } from '../models/bounds.ts';
import { getModel, varietiesOf } from '../models/registry.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, TICKS_PER_SECOND, cellCount, nextRandom } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { letsGoAt } from '../techart/animations/shepherd.animation.ts';
import { materialFor } from '../techart/materials.ts';
import type { MaterialKey } from '../techart/materials.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { HILL_REACH, addToStrip, isHidden, landHeight, reliefOf, stripWidth } from './land.ts';
import { lookOf } from './looks.ts';
import type { Moment, Spot } from './motion.ts';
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

export const TREE = 0;
export const HOUSE = 1;
export const SHEEP = 2;

/** Where the die of the Village Press meets the land, in metres from the middle of its bay. The highest spot stops it. */
const DIE = [-0.9, 0, 0.9].flatMap((x) => [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((z) => ({ x, z })));

/** Things stand in lanes along the strip, laid out so that neighbouring cells never touch. */
const LANES = 5;
/** Seconds in which every sheep has reached its spot, wherever that is. */
const WALK = 2;
/** Seconds that a thing takes to go. Matches the shader. */
const GOING = 0.22;
const LONG_AGO = -1e3;
const NEVER = 1e6;
/** More ticks than this between two frames is a jump in time, and nothing plays its entrance. */
const JUMP = 5;

/** A tree this many cells or fewer from a house stands behind it, by so many metres, and never hides it. */
const BESIDE_HOUSE = 2;
const BEHIND_HOUSE = 1;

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

const standOf = (strip: ReadonlyStrip, slot: number, kind: (typeof KINDS)[number]['field']) =>
  reliefOf(strip.id).stands[strip.land.ground[slot]! > 0 ? 'raised' : 'flat'][kind];

/** Remembers when each thing on a strip came up, so that it can be shown arriving and going. */
export class Arrivals {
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
  /** How far to the front each thing stands. Worked out together with the height. */
  readonly places: Float32Array;
  /**
   * How far to the front each thing may stand, in metres from the middle of the strip. A tree that
   * once made room for a house keeps to its place even if the house goes.
   */
  readonly limits: Float64Array;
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
    this.places = new Float32Array(size);
    this.limits = new Float64Array(size).fill(Infinity);
    this.#ground = Int32Array.from(strip.land.ground);
    this.#seeds = Int32Array.from(strip.land.seed);
  }

  /** How far to the front a thing stands, in metres from the middle of the strip. */
  acrossOf(strip: ReadonlyStrip, slot: number, k: number): number {
    const { seed } = strip.land;
    const i = slot * KINDS.length + k;
    if (this.seeds[i] !== seed[slot]) {
      this.seeds[i] = seed[slot]!;
      drawTraits(this.traits, i * TRAITS, this.seeds[i]!, k);
      this.limits[i] = Infinity;
      this.rises[i] = NaN;
    }
    const inSection = slot % CELLS_PER_SECTION;
    const mirrored = seed[slot - inSection]! % 2 === 0 ? 1 : -1;
    const lane = mirrored * (((inSection * 2 + KINDS[k]!.lane) % LANES) - (LANES - 1) / 2) + this.traits[i * TRAITS + 1]!;
    const { squeeze, across } = standOf(strip, slot, KINDS[k]!.field);
    return Math.min((lane * (stripWidth(strip.id) - 1) * squeeze) / LANES + across, this.limits[i]!);
  }

  /** Works out where a thing stands and how high the land lies there, unless that is known. */
  settle(strip: ReadonlyStrip, slot: number, k: number): void {
    const i = slot * KINDS.length + k;
    if (this.seeds[i] === strip.land.seed[slot] && !Number.isNaN(this.rises[i])) return;
    this.places[i] = this.acrossOf(strip, slot, k);
    this.rises[i] = landHeight(strip, slot - this.traits[i * TRAITS]!, this.places[i]!);
  }

  /** Where the machine that makes a kind of thing has to reach on a cell. */
  spotOf(strip: ReadonlyStrip, slot: number, k: number): Spot {
    this.settle(strip, slot, k);
    const across = this.places[slot * KINDS.length + k]!;
    switch (k) {
      case HOUSE:
        return { across, rise: Math.max(...DIE.map(({ x, z }) => landHeight(strip, inBay(slot, k, x), z))) };
      case SHEEP: {
        const { x, z } = letsGoAt(0);
        return { across, rise: landHeight(strip, inBay(slot, k, x), z) };
      }
      default:
        return { across, rise: this.rises[slot * KINDS.length + k]! };
    }
  }

  /**
   * The way that a sheep has to go from where the crook lets go of it: how much further along the strip, up
   * and to the front it starts, and how far the land in between bulges over the straight line. In metres.
   */
  wayOf(strip: ReadonlyStrip, slot: number): readonly [number, number, number, number] {
    const { across, rise } = this.spotOf(strip, slot, SHEEP);
    const { x, z } = letsGoAt(rise);
    const i = slot * KINDS.length + SHEEP;
    const from = inBay(slot, SHEEP, x);
    const to = slot - this.traits[i * TRAITS]!;
    const middle = landHeight(strip, (from + to) / 2, (z + across) / 2);
    return [(to - from) * CELL_LENGTH, rise - this.rises[i]!, z - across, Math.max(0, middle - (rise + this.rises[i]!) / 2)];
  }

  /** Sends the trees around every house behind it. */
  makeRoom(strip: ReadonlyStrip): void {
    const { house } = strip.land;
    const cells = house.length;
    const back = 0.5 - stripWidth(strip.id) / 2;
    for (let slot = 0; slot < cells; slot++) {
      if (house[slot] === 0) continue;
      const behind = Math.max(back, this.acrossOf(strip, slot, HOUSE) - BEHIND_HOUSE * standOf(strip, slot, 'house').size);
      for (let near = slot - BESIDE_HOUSE; near <= slot + BESIDE_HOUSE; near++) {
        const tree = (near + cells) % cells;
        const i = tree * KINDS.length + TREE;
        if (this.acrossOf(strip, tree, TREE) <= behind) continue;
        this.limits[i] = behind;
        this.rises[i] = NaN;
      }
    }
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

/** Which spot of land lies `x` metres past the middle of a bay when the maker's tool there touches a cell. Counts like landHeight(). */
function inBay(slot: number, k: number, x: number): number {
  return slot + touchOf(KINDS[k]!.maker) - 0.5 - x / CELL_LENGTH;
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

  /** Where a machine of this kind has to reach on a cell, or null if it sets nothing down. */
  spotOf(strip: ReadonlyStrip, slot: number, machine: string): Spot | null {
    const k = KINDS.findIndex(({ maker }) => maker === machine);
    const arrivals = this.#arrivals.find(({ path }) => path === strip.path);
    return k < 0 || !arrivals ? null : arrivals.spotOf(strip, slot, k);
  }

  /** How high the land on a cell reaches, with whatever stands there. In metres from the bare strip. */
  topOf(strip: ReadonlyStrip, slot: number): number {
    const half = stripWidth(strip.id) / 2 - 1;
    let top = Math.max(...[-half, -half / 2, 0, half / 2, half].map((across) => landHeight(strip, slot - 0.5, across)));
    const arrivals = this.#arrivals.find(({ path }) => path === strip.path);
    if (!arrivals) return top;
    for (const [k, { field }] of KINDS.entries()) {
      if (strip.land[field][slot] === 0) continue;
      arrivals.settle(strip, slot, k);
      const i = slot * KINDS.length + k;
      const pools = this.#poolsOf(field);
      const { height } = pools[Math.floor(arrivals.traits[i * TRAITS + 4]! * pools.length)]!;
      top = Math.max(top, arrivals.rises[i]! + height * arrivals.traits[i * TRAITS + 3]! * standOf(strip, slot, field).size);
    }
    return top;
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
          if (is) {
            arrivals.born[i] = quiet ? -Infinity : now + wait;
            arrivals.limits[i] = Infinity;
            arrivals.rises[i] = NaN;
          } else if (!quiet && !isHidden(strip, slot)) {
            arrivals.gone[i] = now;
            this.#goingUntil = now + GOING * TICKS_PER_SECOND;
          }
        }
      }
      arrivals.makeRoom(strip);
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
    const arrivals = this.#arrivals[index]!;
    const { born, gone, traits, places, rises } = arrivals;
    const { stands: standsOn } = reliefOf(strip.id);
    for (let slot = 0; slot < cells; slot++) {
      if (isHidden(strip, slot)) continue;
      for (const [k, kind] of KINDS.entries()) {
        const i = slot * KINDS.length + k;
        const stands = land[kind.field][slot] !== 0;
        const wentAt = (gone[i]! - now) / TICKS_PER_SECOND;
        if (!stands && wentAt <= -GOING) continue;

        const at = i * TRAITS;
        arrivals.settle(strip, slot, k);
        const into = traits[at]!;

        const pools = this.#poolsOf(kind.field);
        const pool = pools[Math.floor(traits[at + 4]! * pools.length)]!;
        const shape = this.#near.isNear(index, slot) ? pool.near : pool.far;
        const size = traits[at + 3]! * standsOn[land.ground[slot]! > 0 ? 'raised' : 'flat'][kind.field].size;
        shape.onStrip.push(slot - into, path.z + places[i]!, traits[at + 2]!, size);
        shape.stripBase.push(index, rises[i]!, pool.height * size);
        shape.thingLife.push(
          Math.max(LONG_AGO, (born[i]! - now) / TICKS_PER_SECOND),
          stands ? Math.max(LONG_AGO, (land[kind.sets][slot]! - now) / TICKS_PER_SECOND) : LONG_AGO,
          kind.comes,
          stands ? NEVER : wentAt,
        );
        if (k === SHEEP && now - born[i]! < WALK * TICKS_PER_SECOND) shape.thingWay.push(...arrivals.wayOf(strip, slot));
        else shape.thingWay.push(0, 0, 0, 0);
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
  readonly thingWay = new GrowingAttribute('thingWay', 4);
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
    return [this.onStrip, this.stripBase, this.thingLife, this.thingWay, this.instanceLook];
  }
}
