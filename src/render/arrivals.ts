/** What a strip's land does not say about the things on it: how each one stands, and since when. */
import { MathUtils } from 'three';
import type { Matrix4 } from 'three';
import { manifest } from '../content/manifest.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, MOUNTAINS, cellCount, nextRandom } from '../sim/index.ts';
import type { DeepReadonly, Strip, Thing } from '../sim/index.ts';
import { letsGoAt } from '../techart/animations/shepherd.animation.ts';
import { HILL_REACH, landHeight, reliefOf, stripWidth } from './land.ts';
import type { Lie } from './land-pool.ts';
import { lookOf } from './looks.ts';
import type { Spot } from './motion.ts';
import { frameAt } from './route.ts';
import { pickVariety } from './varieties.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

interface Kind {
  field: Thing;
  sets: 'treeSetAt' | 'houseSetAt' | 'sheepSetAt';
  /** How it arrives. The numbers are those of thingLife.z. */
  comes: number;
  lane: number;
  /** How far it may be turned to either side. */
  turn: number;
  /** Whether half of them look the other way. */
  flip: boolean;
  maker: string;
}

/** How each kind of thing arrives and stands. */
export const KINDS: readonly Kind[] = [
  { field: 'tree', sets: 'treeSetAt', comes: 0, lane: 1, turn: Math.PI, flip: false, maker: 'planter' },
  // Houses and sheep keep their good side towards the windows.
  { field: 'house', sets: 'houseSetAt', comes: 1, lane: 0, turn: 0.35, flip: false, maker: 'village-press' },
  { field: 'sheep', sets: 'sheepSetAt', comes: 2, lane: 4, turn: 0.6, flip: true, maker: 'shepherd' },
];
export const TREE = 0;
export const HOUSE = 1;
export const SHEEP = 2;

/** Where the die of the Village Press meets the land, in metres from the middle of its bay. The highest spot stops it. */
const DIE = [-0.9, 0, 0.9].flatMap((x) => [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((z) => ({ x, z })));

/** The way of arriving of a thing that fell from another run. */
export const FELL = 3;

/** Things stand in lanes along the strip, laid out so that neighbouring cells never touch. */
const LANES = 5;

/** How the land goes on around a thing is measured this many metres to every side. */
const FOOT = 0.35;
/** Where two hills meet the land has a crease, and nothing bends that sharply. Per metre. */
const MOST_BEND = 0.6;

/** A tree this many cells or fewer from a house stands behind it, by so many metres, and never hides it. */
const BESIDE_HOUSE = 2;
const BEHIND_HOUSE = 1;

/** What is random about a thing: into its cell, across its lane, turn, scale, variety, tone. */
const TRAITS = 6;
const SCALE = 3;

/** How one thing stands. */
export interface Stand {
  /** Where along the strip, counted like the attribute `onStrip`: its slot, minus how far into the cell. */
  along: number;
  /** Metres from the middle of the strip, and up from flat ground. */
  across: number;
  rise: number;
  turn: number;
  scale: number;
  /** Which of the models that show this kind, as numbered by modelsOf(). */
  variety: number;
  tone: number;
}

/** When a thing came up and when it went, in ticks, and how it came, as in thingLife.z. */
export interface Life {
  born: number;
  gone: number;
  comes: number;
}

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
  traits[at + SCALE] = 0.9 + nextRandom(random) * 0.2;
  traits[at + 4] = nextRandom(random);
  traits[at + 5] = nextRandom(random);
}

/** Where things of a kind go on this cell, and how large they are. The strip's relief decides. */
const siteOf = (strip: ReadonlyStrip, slot: number, kind: Thing) =>
  reliefOf(strip.id).stands[strip.land.ground[slot]! > 0 ? 'raised' : 'flat'][kind];

/** Remembers when each thing on a strip came up, so that it can be shown arriving and going. */
export class Arrivals {
  readonly path: ReadonlyStrip['path'];
  /** For each cell and kind. */
  readonly #stood: Uint8Array;
  readonly #lives: Life[];
  readonly #traits: Float32Array;
  readonly #seedOf: Int32Array;
  /** Height of the land under each thing, or NaN until it is needed. */
  readonly #rises: Float32Array;
  /** How the land goes on around each thing, where that has been asked for. */
  readonly #lies: (Lie | null)[];
  /** Which model shows each thing, or -1 until it is chosen. Once up, a thing keeps its looks. */
  readonly #varieties: Int8Array;
  /** How far to the front each thing stands. Worked out together with the height. */
  readonly #places: Float32Array;
  /**
   * How far to the front each thing may stand, in metres from the middle of the strip. A tree that
   * once made room for a house keeps to its place even if the house goes.
   */
  readonly #limits: Float64Array;
  /** The land that the heights were worked out from. */
  readonly #ground: Int32Array;
  readonly #seeds: Int32Array;
  /** Cells on which something has come up or the ground has changed since the last settle(). Null: all of them. */
  #stirred: Set<number> | null = null;
  readonly #stand: Stand = { along: 0, across: 0, rise: 0, turn: 0, scale: 1, variety: 0, tone: 0 };

  constructor(strip: ReadonlyStrip) {
    this.path = strip.path;
    const size = cellCount(strip) * KINDS.length;
    this.#stood = new Uint8Array(size);
    this.#lives = Array.from({ length: size }, () => ({ born: -Infinity, gone: -Infinity, comes: 0 }));
    this.#traits = new Float32Array(size * TRAITS);
    this.#seedOf = new Int32Array(size).fill(-1);
    this.#rises = new Float32Array(size).fill(NaN);
    this.#lies = new Array<Lie | null>(size).fill(null);
    this.#varieties = new Int8Array(size).fill(-1);
    this.#places = new Float32Array(size);
    this.#limits = new Float64Array(size).fill(Infinity);
    this.#ground = Int32Array.from(strip.land.ground);
    this.#seeds = Int32Array.from(strip.land.seed);
  }

  /** Forgets the heights around every cell whose hills have changed. */
  noticeGround({ land: { ground, seed } }: ReadonlyStrip): void {
    const cells = ground.length;
    for (let slot = 0; slot < cells; slot++) {
      const flat = ground[slot] === 0 && this.#ground[slot] === 0;
      if (ground[slot] === this.#ground[slot] && seed[slot] === this.#seeds[slot]) continue;
      this.#ground[slot] = ground[slot]!;
      this.#seeds[slot] = seed[slot]!;
      this.#stirred?.add(slot);
      if (flat) continue;
      for (let near = slot - HILL_REACH - 1; near <= slot + HILL_REACH + 1; near++) {
        const i = ((near + cells) % cells) * KINDS.length;
        this.#rises.fill(NaN, i, i + KINDS.length);
      }
    }
  }

  /** How far to the front a thing of kind `k` stands, or would, in metres from the middle of the strip. */
  acrossOf(strip: ReadonlyStrip, slot: number, k: number): number {
    const { seed } = strip.land;
    const i = slot * KINDS.length + k;
    const at = i * TRAITS;
    if (this.#seedOf[i] !== seed[slot]) {
      this.#seedOf[i] = seed[slot]!;
      drawTraits(this.#traits, at, seed[slot]!, k);
      this.#release(i);
    }
    const inSection = slot % CELLS_PER_SECTION;
    const mirrored = seed[slot - inSection]! % 2 === 0 ? 1 : -1;
    const lane = mirrored * (((inSection * 2 + KINDS[k]!.lane) % LANES) - (LANES - 1) / 2) + this.#traits[at + 1]!;
    const { squeeze, across } = siteOf(strip, slot, KINDS[k]!.field);
    return Math.min((lane * (stripWidth(strip.id) - 1) * squeeze) / LANES + across, this.#limits[i]!);
  }

  /** Call it once all has been noticed and before anything is drawn: gives newcomers their looks, and makes room for them. */
  settle(strip: ReadonlyStrip): void {
    const { seed } = strip.land;
    for (const slot of this.#stirred ?? seed.keys()) for (const k of KINDS.keys()) this.#dress(strip, slot, k);
    if (!this.#stirred) this.makeRoom(strip);
    else for (const slot of this.#stirred) this.makeRoom(strip, slot);
    this.#stirred = new Set();
  }

  /** Chooses the model of a thing that has just come up. */
  #dress(strip: ReadonlyStrip, slot: number, k: number): void {
    const cells = cellCount(strip);
    const i = slot * KINDS.length + k;
    if (this.#stood[i] === 0) return;
    // Makes sure of its traits.
    this.acrossOf(strip, slot, k);
    if (this.#varieties[i]! >= 0) return;
    const at = (further: number) => {
      const other = ((((slot + further) % cells) + cells) % cells) * KINDS.length + k;
      return this.#stood[other] === 1 ? this.#varieties[other]! : -1;
    };
    this.#varieties[i] = pickVariety(KINDS[k]!.field, this.#traits[i * TRAITS + 4]!, at, strip.id !== MOUNTAINS);
  }

  /** Sends the trees around every house behind it. With `around`, only near that slot. */
  makeRoom(strip: ReadonlyStrip, around?: number): void {
    const { house } = strip.land;
    const cells = house.length;
    const back = 0.5 - stripWidth(strip.id) / 2;
    const [first, last] = around === undefined ? [0, cells - 1] : [around - BESIDE_HOUSE, around + BESIDE_HOUSE];
    for (let at = first; at <= last; at++) {
      const slot = (at + cells) % cells;
      if (house[slot] === 0) continue;
      const behind = Math.max(back, this.acrossOf(strip, slot, HOUSE) - BEHIND_HOUSE * siteOf(strip, slot, 'house').size);
      for (let near = slot - BESIDE_HOUSE; near <= slot + BESIDE_HOUSE; near++) {
        const tree = (near + cells) % cells;
        const i = tree * KINDS.length + TREE;
        if (this.acrossOf(strip, tree, TREE) <= behind) continue;
        this.#limits[i] = behind;
        this.#rises[i] = NaN;
      }
    }
  }

  /** How a thing of kind `k` stands on this cell, or would. The next call reuses the answer. */
  stand(strip: ReadonlyStrip, slot: number, k: number): Readonly<Stand> {
    const i = slot * KINDS.length + k;
    const at = i * TRAITS;
    const stand = this.#stand;
    if (this.#seedOf[i] !== strip.land.seed[slot] || Number.isNaN(this.#rises[i])) {
      this.#places[i] = this.acrossOf(strip, slot, k);
      this.#rises[i] = landHeight(strip, slot - this.#traits[at]!, this.#places[i]!);
      this.#lies[i] = null;
    }
    stand.along = slot - this.#traits[at]!;
    stand.across = this.#places[i]!;
    stand.rise = this.#rises[i]!;
    stand.turn = this.#traits[at + 2]!;
    stand.scale = this.#traits[at + SCALE]! * siteOf(strip, slot, KINDS[k]!.field).size;
    stand.variety = Math.max(0, this.#varieties[i]!);
    stand.tone = this.#traits[at + 5]!;
    return stand;
  }

  /** How the land goes on around a thing of kind `k`, for what lies flat on it. */
  lieAt(strip: ReadonlyStrip, slot: number, k: number): Lie {
    const { along, across, rise } = this.stand(strip, slot, k);
    const i = slot * KINDS.length + k;
    const known = this.#lies[i];
    if (known) return known;
    const height = (x: number, z: number) => landHeight(strip, along - x / CELL_LENGTH, across + z);
    const climb = (behind: number, before: number) => (before - behind) / (FOOT * 2);
    const bend = (behind: number, before: number) => MathUtils.clamp((behind + before - rise * 2) / (2 * FOOT * FOOT), -MOST_BEND, MOST_BEND);
    const [rear, ahead, back, front] = [height(-FOOT, 0), height(FOOT, 0), height(0, -FOOT), height(0, FOOT)];
    return (this.#lies[i] = [climb(rear, ahead), climb(back, front), bend(rear, ahead), bend(back, front)]);
  }

  /** Where the machine that makes a kind of thing has to reach on a cell. */
  spotOf(strip: ReadonlyStrip, slot: number, k: number): Spot {
    const { across, rise } = this.stand(strip, slot, k);
    switch (k) {
      case HOUSE:
        return { across, rise: Math.max(...DIE.map(({ x, z }) => landHeight(strip, inBay(slot, k, x), z))) };
      case SHEEP: {
        const { x, z } = letsGoAt(0);
        return { across, rise: landHeight(strip, inBay(slot, k, x), z) };
      }
      default:
        return { across, rise };
    }
  }

  /**
   * The way that a sheep has to go from where the crook lets go of it: how much further along the strip, up
   * and to the front it starts, and how far the land halfway there bulges over the straight line. In metres.
   * It goes along the strip first and to the front later, so halfway it has a quarter of the one behind it
   * and three quarters of the other ahead, as in the shader.
   */
  wayOf(strip: ReadonlyStrip, slot: number): readonly [number, number, number, number] {
    const { across, rise } = this.spotOf(strip, slot, SHEEP);
    const { x, z } = letsGoAt(rise);
    const from = inBay(slot, SHEEP, x);
    const { along: to, rise: ends } = this.stand(strip, slot, SHEEP);
    const middle = landHeight(strip, to + (from - to) / 4, across + ((z - across) * 3) / 4);
    return [(to - from) * CELL_LENGTH, rise - ends, z - across, Math.max(0, middle - (rise + ends) / 2)];
  }

  /** A thing comes down on another cell. It is still the same one, so it brings size, variety and tone. */
  moveTo(strip: ReadonlyStrip, from: number, to: number, k: number): void {
    this.acrossOf(strip, from, k);
    this.acrossOf(strip, to, k);
    const source = (from * KINDS.length + k) * TRAITS;
    this.#traits.copyWithin((to * KINDS.length + k) * TRAITS + SCALE, source + SCALE, source + TRAITS);
    this.arrive(to, k, -Infinity, FELL);
    this.#varieties[to * KINDS.length + k] = this.#varieties[from * KINDS.length + k]!;
  }

  /** Whether it stood there when it was last told to arrive or to leave. */
  stood(slot: number, k: number): boolean {
    return this.#stood[slot * KINDS.length + k] === 1;
  }

  life(slot: number, k: number): Readonly<Life> {
    return this.#lives[slot * KINDS.length + k]!;
  }

  /** It comes up at tick `at`. -Infinity: it has always been there. Told again, it only comes at another time. */
  arrive(slot: number, k: number, at: number, comes = KINDS[k]!.comes): void {
    const i = slot * KINDS.length + k;
    if (this.#stood[i] === 0) this.#release(i);
    this.#stood[i] = 1;
    this.#stirred?.add(slot);
    Object.assign(this.#lives[i]!, { born: at, comes });
  }

  /** It goes at tick `at`. -Infinity: it is gone already. */
  leave(slot: number, k: number, at: number): void {
    this.#stood[slot * KINDS.length + k] = 0;
    this.#lives[slot * KINDS.length + k]!.gone = at;
  }

  /** It may stand anywhere again, and look like anything. */
  #release(i: number): void {
    this.#limits[i] = Infinity;
    this.#rises[i] = NaN;
    this.#varieties[i] = -1;
  }
}

/** Puts a thing where the shader would, on a strip that has moved `travel` cells. */
export function standAt(strip: ReadonlyStrip, travel: number, { along, across, rise, turn, scale }: Readonly<Stand>, out: Matrix4): Matrix4 {
  const cells = cellCount(strip);
  const place = (((travel - along) % cells) + cells) % cells;
  const { elements: e } = frameAt(strip.path, place, out);
  const [ax, ay, ux, uy] = [e[0]!, e[1]!, e[4]!, e[5]!];
  const c = Math.cos(turn) * scale, s = Math.sin(turn) * scale;
  return out.set(
    ax * c, ux * scale, ax * s, e[12]! + ux * rise,
    ay * c, uy * scale, ay * s, e[13]! + uy * rise,
    -s, 0, c, e[14]! + across,
    0, 0, 0, 1,
  );
}

/** Which spot of land lies `x` metres past the middle of a bay when the maker's tool there touches a cell. Counts like landHeight(). */
function inBay(slot: number, k: number, x: number): number {
  return slot + touchOf(KINDS[k]!.maker) - 0.5 - x / CELL_LENGTH;
}

/** The fraction of a cell at which the maker's tool touches the land, or 0 while it has no entry. */
export function touchOf(maker: string): number {
  return manifest.some((entry) => entry.id === maker) ? lookOf(maker).strikeAt : 0;
}
