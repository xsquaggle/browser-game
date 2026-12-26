import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';
import type { Object3D } from 'three';
import { MOUNTAIN_WIDTH, STRIP_THICKNESS, STRIP_WIDTH } from '../models/measures.ts';
import { FIELDS, fieldLine, hedgerow, verge } from '../models/parts/fields.ts';
import { hills } from '../models/parts/hills.ts';
import { mountains } from '../models/parts/mountains.ts';
import type { Detail, Landform } from '../models/parts/relief.ts';
import { slat } from '../models/parts/slats.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, MOUNTAINS, cellCount, nextRandom, placeOf, slotAt } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import { inkNumber } from '../techart/style/inks.ts';
import { addToStrip, hillsOn, isHidden, reliefOf, stripWidth } from './land.ts';
import { LandPool } from './land-pool.ts';
import type { Shadow } from './land-pool.ts';
import { NearSections } from './near-sections.ts';
import type { Quality } from './quality.ts';
import type { Routes } from './route.ts';
import type { StripPlacement } from './strip-placement.ts';
import { allIn } from './varieties.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

const HALF = STRIP_WIDTH / 2;

/** The surface of every strip: a printed sheet on wooden slats, with hills on top. */
export class Ground {
  readonly #sheet: Sheet;
  /** By the width of the strip. */
  readonly #slats: ReadonlyMap<number, LandPool>;
  readonly #hills = new Map<Landform, Raised>();
  readonly #hedges: ByDetail;
  readonly #verge: LandPool;
  readonly #near = new NearSections();
  /** True once land has changed since the hills were last put in place. */
  #stirred = true;

  constructor(parent: Object3D, placement: StripPlacement) {
    this.#sheet = new Sheet(parent, materialFor('solid', placement.bent));
    // The sheet on top of them casts the shadow for both.
    const slats = (width: number) => new LandPool(parent, 'slats', slat(width), materialFor('solid', placement), 'none');
    this.#slats = new Map([STRIP_WIDTH, MOUNTAIN_WIDTH].map((width) => [width, slats(width)]));
    const land = (name: string, shape: (detail: Detail) => BufferGeometry, shadow: Shadow = 'none'): ByDetail => {
      const pool = (geometry: BufferGeometry) => new LandPool(parent, name, geometry, materialFor('solid', placement.bent), shadow);
      const geometries = { near: shape('near'), far: shape('far') };
      const near = pool(geometries.near);
      return { near, far: geometries.far === geometries.near ? near : pool(geometries.far) };
    };
    const all = [...hills.landforms, ...mountains.landforms];
    const several = (name: string, shapes: readonly BufferGeometry[], shadow: Shadow) =>
      new LandPool(parent, name, allIn(shapes), materialFor('solid', placement.severalBent), shadow);
    // From afar a hill has so few triangles that one mesh can hold them all and show one. So do the ranges, which cast no shadow.
    for (const [name, landforms] of Object.entries({ hills: all.filter(({ castsShadow }) => castsShadow !== false), mountains: all.filter(({ castsShadow }) => castsShadow === false) })) {
      const shapes = landforms.map(({ grassed }) => grassed('far'));
      const far = several(name, shapes, 'none');
      // With or without grass, near or far, the outline is the same. So one shape casts the shadow of all.
      const shadow = name === 'hills' ? several(name, shapes, 'only') : null;
      for (const [variety, landform] of landforms.entries()) {
        // So simple that a second shape for afar would cost more in draw calls than it saves in triangles.
        const bare = landform.bare('near');
        const near = landform.grassed('near');
        this.#hills.set(landform, {
          variety,
          bare: land(name, () => bare),
          grassed: { near: near === shapes[variety] ? far : new LandPool(parent, name, near, materialFor('solid', placement.bent), 'none'), far },
          shadow,
        });
      }
    }
    this.#hedges = land('hedges', hedgerow, 'also');
    this.#verge = new LandPool(parent, 'hedges', verge(), materialFor('solid', placement.bent), 'none');
  }

  /** After a strip was added, spliced into another path or loaded. */
  rebuild(strips: readonly ReadonlyStrip[]): void {
    this.#sheet.rebuild(strips);
    this.#layBoards(strips);
    this.#stirred = true;
  }

  update(strips: readonly ReadonlyStrip[], changes: readonly (readonly number[])[]): void {
    this.#sheet.update(strips, changes);
    if (strips.some(({ id }, i) => id === MOUNTAINS && changes[i]!.length > 0)) this.#layBoards(strips);
    // On an open strip a hill disappears into the roll at every step, changed or not.
    if (changes.some((slots) => slots.length > 0) || strips.some((strip) => !strip.joined)) this.#stirred = true;
  }

  setQuality({ nearDistance }: Quality): void {
    this.#near.setReach(nearDistance);
  }

  /**
   * The boards that carry the strips. Where the mountains are still blank, paper covers them:
   * seen over blank hills, their ends would be a bright line between white and white.
   */
  #layBoards(strips: readonly ReadonlyStrip[]): void {
    for (const pool of this.#slats.values()) pool.begin();
    for (const [index, { id, path, land }] of strips.entries()) {
      const pool = this.#slats.get(stripWidth(id))!;
      for (const [slot, grass] of land.grass.entries()) {
        const covered = id === MOUNTAINS && grass === 0;
        pool.add(index, slot - 0.5, path.z, { inkA: inkNumber(covered ? reliefOf(id).paper[0] : 'timber') });
      }
    }
    for (const pool of this.#slats.values()) pool.end();
  }

  /** Puts the hills in place again if land has changed, or if some came near to `eye` or went. */
  raise(strips: readonly ReadonlyStrip[], eye: { x: number; y: number; z: number }, routes?: Routes): void {
    if (!this.#near.update(strips, eye, routes) && !this.#stirred) return;
    this.#stirred = false;
    this.#near.beginCount(strips);
    const looks = [this.#hedges, ...[...this.#hills.values()].flatMap(({ bare, grassed }) => [bare, grassed])];
    const pools = new Set(looks.flatMap(({ near, far }) => [near, far]));
    for (const { shadow } of this.#hills.values()) if (shadow) pools.add(shadow);
    pools.add(this.#verge);
    for (const pool of pools) pool.begin();
    for (const [index, strip] of strips.entries()) {
      const { landforms, paper } = reliefOf(strip.id);
      const { ground, grass, snow } = strip.land;
      const cells = cellCount(strip);
      for (let slot = 0; slot < cells; slot++) {
        if (isHidden(strip, slot)) continue;
        const detail = this.#near.isNear(index, slot) ? 'near' : 'far';
        const sunny = this.#near.isSunny(index, slot);
        for (const { shape, across, size, turned, inks: [a, b] } of hillsOn(strip, slot)) {
          const { bare, grassed, shadow, variety } = this.#hills.get(landforms[shape]!)!;
          const green = grass[slot]! > 0;
          const [inkA, inkB] = (green ? [a, b] : paper).map(inkNumber) as [number, number];
          const copy = { size, turn: turned ? Math.PI : 0, inkA, inkB, snow: snow[slot]! > 0, variety };
          (green ? grassed : bare)[detail].add(index, slot - 0.5, strip.path.z + across, copy);
          if (sunny) shadow?.add(index, slot - 0.5, strip.path.z + across, copy);
          this.#near.count(index, slot);
        }
        // A hedge stands where two flat fields meet.
        const before = (slot + cells - 1) % cells;
        const flat = grass[slot]! > 0 && grass[before]! > 0 && ground[slot] === 0 && ground[before] === 0;
        const size = stripWidth(strip.id) / STRIP_WIDTH;
        if (slot % CELLS_PER_SECTION === 0 && flat) this.#hedges[detail].add(index, slot - 1, strip.path.z, { size, snow: snow[slot]! > 0 });
        if (strip.id === MOUNTAINS && grass[slot]! > 0) this.#addVerge(index, strip, slot);
      }
    }
    for (const pool of pools) pool.end();
  }

  /** No two cells have the same bushes, and now and then one has got away from the gardener. */
  #addVerge(index: number, { path, land }: ReadonlyStrip, slot: number): void {
    const random = { random: land.seed[slot]! * 8 + 6 };
    const size = 0.95 + nextRandom(random) ** 5 * 1.05;
    const turn = nextRandom(random) < 0.5 ? Math.PI : 0;
    this.#verge.add(index, slot - 0.5, path.z + MOUNTAIN_WIDTH / 2, { size, turn, snow: land.snow[slot]! > 0 });
  }
}

type ByDetail = Record<Detail, LandPool>;

/** What draws the copies of a landform. */
interface Raised {
  bare: ByDetail;
  grassed: ByDetail;
  shadow: LandPool | null;
  /** Which one it is in the pools that it shares with others. */
  variety: number;
}

interface SheetVertex {
  /** How far into the cell, 0 at the rear edge to 1 at the front. */
  into: number;
  height: number;
  across: number;
  normal: readonly [number, number, number];
  tone: number;
  fold: number;
  cutEdge: boolean;
}

const ACROSS = 8;
const FURROW = [0.1, -0.42, -0.42, 0.1];
const INTO = [0, 0.5, 0.5, 1];
/** Blank paper has a fold across it every so many cells. Without it nobody sees empty land move. */
const FOLD_EVERY = 4;
const FOLD = [0, 0, -0.9, 0];
/** Bare land that is brown is no brighter than its cut edge, or the two are a beam of wood on the horizon. */
const DULL = -0.25;

/** One cell of the sheet: its top, and the edge where the soil shows. */
const { vertices: CELL, index: CELL_INDEX } = sheetCell();

function sheetCell(): { vertices: SheetVertex[]; index: number[] } {
  const vertices: SheetVertex[] = [];
  const index: number[] = [];
  const grid = (columns: number, rows: number, at: (column: number, row: number) => SheetVertex) => {
    const first = vertices.length;
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) vertices.push(at(column, row));
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = first + row * (columns + 1) + column;
        index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
      }
    }
  };
  grid(3, ACROSS, (column, row) => ({
    into: INTO[column]!,
    height: 0,
    across: (row / ACROSS) * STRIP_WIDTH - HALF,
    normal: [0, 1, 0],
    tone: FURROW[column]!,
    fold: FOLD[column]!,
    cutEdge: false,
  }));
  for (const side of [1, -1]) {
    grid(1, 1, (column, row) => ({
      into: side > 0 ? column : 1 - column,
      height: row === 0 ? 0 : -STRIP_THICKNESS,
      across: side * HALF,
      normal: [0, 0, side],
      tone: 0,
      fold: 0,
      cutEdge: true,
    }));
  }
  return { vertices, index };
}

/**
 * Up to so many cells before its end the strip has stripes across it, to say that this is the last of
 * the roll. The very last ones are plain, so that nothing is as red there as the stitches will be.
 */
const STRIPED = 8 * CELLS_PER_SECTION;
const PLAIN = CELLS_PER_SECTION;
/** Cells to a stripe, and as many in between. */
const STRIPE = 2;
/** As many cells as can come off the roll from one frame to the next, at the most. */
const FRESH = 8;

function isStriped(strip: ReadonlyStrip, slot: number): boolean {
  if (strip.joined) return false;
  const left = strip.roll + placeOf(strip, slot);
  return left >= PLAIN && left < STRIPED && Math.floor(left / STRIPE) % 2 === 1;
}

/** One mesh for the flat ground of all strips. After a tick only changed cells are written. */
class Sheet {
  readonly #geometry = new BufferGeometry();
  /** Vertex at which each strip begins. */
  #starts: number[] = [];

  constructor(parent: Object3D, materials: DrawMaterials) {
    addToStrip(parent, 'ground', this.#geometry, materials);
  }

  rebuild(strips: readonly ReadonlyStrip[]): void {
    let cells = 0;
    this.#starts = strips.map((strip) => {
      const start = cells * CELL.length;
      cells += cellCount(strip);
      return start;
    });
    // Three.js cannot resize a buffer. Disposing frees the old ones.
    this.#geometry.dispose();
    const vertices = cells * CELL.length;
    for (const [name, size] of Object.entries({ position: 3, normal: 3, onStrip: 4, stripBase: 2 })) {
      const attribute = new BufferAttribute(new Float32Array(vertices * size), size);
      this.#geometry.setAttribute(name, attribute.setUsage(DynamicDrawUsage));
    }
    this.#geometry.setAttribute('ink', new BufferAttribute(new Uint8Array(vertices * 4), 4).setUsage(DynamicDrawUsage));
    const index = new Uint32Array(cells * CELL_INDEX.length);
    for (let cell = 0; cell < cells; cell++) {
      for (const [i, vertex] of CELL_INDEX.entries()) index[cell * CELL_INDEX.length + i] = cell * CELL.length + vertex;
    }
    this.#geometry.setIndex(new BufferAttribute(index, 1));

    const { position, normal, onStrip, stripBase } = this.#geometry.attributes as Record<string, BufferAttribute>;
    for (const [number, strip] of strips.entries()) {
      const narrow = stripWidth(strip.id) / STRIP_WIDTH;
      for (let slot = 0; slot < cellCount(strip); slot++) {
        for (const [i, { into, height, across, normal: facing }] of CELL.entries()) {
          const v = this.#starts[number]! + slot * CELL.length + i;
          // Measured from the middle of the cell, which alone decides where on the strip it lies.
          // A hair longer than the cell, or the background shines through the joints.
          position!.setXYZ(v, (into - 0.5) * (CELL_LENGTH + 0.002) + fieldLine(across) * narrow, height, across * narrow);
          normal!.setXYZ(v, ...facing);
          onStrip!.setXYZW(v, slot - 0.5, strip.path.z, 0, 1);
          stripBase!.setXY(v, number, 0);
        }
        this.#print(number, strip, slot);
      }
    }
  }

  update(strips: readonly ReadonlyStrip[], changes: readonly (readonly number[])[]): void {
    const attribute = this.#geometry.getAttribute('ink') as BufferAttribute;
    attribute.clearUpdateRanges();
    for (const [number, strip] of strips.entries()) {
      // What comes off the end of the roll is new, also where the rules see no change.
      const fresh = !strip.joined && strip.roll < STRIPED ? Array.from({ length: FRESH }, (_, place) => slotAt(strip, place)) : [];
      for (const slot of new Set([...changes[number]!, ...fresh])) {
        this.#print(number, strip, slot);
        attribute.addUpdateRange((this.#starts[number]! + slot * CELL.length) * 4, CELL.length * 4);
        attribute.needsUpdate = true;
      }
    }
  }

  /** The shape of the sheet never changes, only what is printed on it. The last sections of the roll come striped. */
  #print(number: number, strip: ReadonlyStrip, slot: number): void {
    const attribute = this.#geometry.getAttribute('ink') as BufferAttribute;
    const { grass, snow } = strip.land;
    const field = FIELDS[Math.floor(slot / CELLS_PER_SECTION) % FIELDS.length]!;
    const printed = grass[slot]! > 0 && snow[slot] === 0;
    const paper = reliefOf(strip.id).paper[0];
    const top = inkNumber(printed ? field.ink : isStriped(strip, slot) ? 'vermilion' : snow[slot]! > 0 ? 'paper' : paper);
    const dull = inkNumber('kraft');
    const edge = inkNumber(grass[slot]! > 0 ? 'plum' : paper);
    const start = this.#starts[number]! + slot * CELL.length;
    const folded = grass[slot] === 0 && slot % FOLD_EVERY === 0;
    for (const [i, { tone, fold, cutEdge }] of CELL.entries()) {
      const chosen = cutEdge ? edge : top;
      const shade = cutEdge ? 0 : printed ? (field.furrowed ? tone : 0) : chosen === dull ? DULL : folded ? fold : 0;
      attribute.setXYZW(start + i, chosen, 128 + Math.round(shade * 127), chosen, 0);
    }
  }
}
