import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferGeometry, PlaneGeometry } from 'three';
import type { Mesh, Object3D } from 'three';
import { block, crease, ink, join } from '../models/kit.ts';
import { MOUNTAIN_WIDTH, STRIP_THICKNESS, STRIP_WIDTH } from '../models/measures.ts';
import { FIELDS, fieldLine, hedgerow } from '../models/parts/fields.ts';
import { hills } from '../models/parts/hills.ts';
import { mountains } from '../models/parts/mountains.ts';
import type { Detail, Landform } from '../models/parts/relief.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, MOUNTAINS, cellCount } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import { inkNumber } from '../techart/style/inks.ts';
import { GrowingAttribute } from './growing-attribute.ts';
import { addToStrip, hillsOn, isHidden, reliefOf, stripWidth, onlyCastShadow } from './land.ts';
import { NearSections } from './near-sections.ts';
import type { Quality } from './quality.ts';
import type { Routes } from './route.ts';
import type { StripPlacement } from './strip-placement.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

const HALF = STRIP_WIDTH / 2;

/** The surface of every strip: a printed sheet on wooden slats, with hills on top. */
export class Ground {
  readonly #sheet: Sheet;
  /** By the width of the strip. */
  readonly #slats: ReadonlyMap<number, LandPool>;
  readonly #hills = new Map<Landform, { bare: ByDetail; grassed: ByDetail; shadow: LandPool | null }>();
  readonly #hedges: ByDetail;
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
    for (const [name, { landforms }] of Object.entries({ hills, mountains })) {
      for (const landform of landforms) {
        const { grassed, castsShadow } = landform;
        // So simple that a second shape for afar would cost more in draw calls than it saves in triangles.
        const bare = landform.bare('near');
        // With or without grass, near or far, the outline is the same. So one shape casts the shadow of all.
        const shadow = castsShadow === false ? null : new LandPool(parent, name, bare, materialFor('solid', placement.bent), 'only');
        this.#hills.set(landform, { bare: land(name, () => bare), grassed: land(name, grassed), shadow });
      }
    }
    this.#hedges = land('hedges', hedgerow, 'also');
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
        pool.add(index, slot - 0.5, path.z, { inkA: inkNumber(covered ? 'paper' : 'timber') });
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
    for (const pool of pools) pool.begin();
    for (const [index, strip] of strips.entries()) {
      const { landforms } = reliefOf(strip.id);
      const { ground, grass, snow } = strip.land;
      const cells = cellCount(strip);
      for (let slot = 0; slot < cells; slot++) {
        if (isHidden(strip, slot)) continue;
        const detail = this.#near.isNear(index, slot) ? 'near' : 'far';
        const sunny = this.#near.isSunny(index, slot);
        for (const { shape, across, size, turned, inks: [a, b] } of hillsOn(strip, slot)) {
          const { bare, grassed, shadow } = this.#hills.get(landforms[shape]!)!;
          const copy = { size, turn: turned ? Math.PI : 0, inkA: inkNumber(a), inkB: inkNumber(b), snow: snow[slot]! > 0 };
          (grass[slot]! > 0 ? grassed : bare)[detail].add(index, slot - 0.5, strip.path.z + across, copy);
          if (sunny) shadow?.add(index, slot - 0.5, strip.path.z + across, copy);
          this.#near.count(index, slot);
        }
        // A hedge stands where two flat fields meet.
        const before = (slot + cells - 1) % cells;
        const flat = grass[slot]! > 0 && grass[before]! > 0 && ground[slot] === 0 && ground[before] === 0;
        if (slot % CELLS_PER_SECTION === 0 && flat) this.#hedges[detail].add(index, slot - 1, strip.path.z, { snow: snow[slot]! > 0 });
      }
    }
    for (const pool of pools) pool.end();
  }
}

/**
 * One of the boards that carry a strip. Only its two ends are solid. Between them there is just
 * the side that is seen from inside the loop: whoever looks along a board that is solid from end
 * to end sees specks of it through the land, because the depth of such a face is a guess.
 */
function slat(width: number): BufferGeometry {
  const [long, wide, high, below, bevel, solid] = [CELL_LENGTH - 0.07, width + 0.3, 0.14, 0.34, 0.03, 0.4];
  const end = openAt(block(long, high, solid, { bevel }).translate(0, -below, (wide - solid) / 2), wide / 2 - solid + bevel);
  // Lower than the ends, so that the cellars of the houses stay above it, also where a house tilts on its way round a wheel.
  const inside = (along: number, y: number) => crease(new PlaneGeometry(along, wide).rotateX(Math.PI / 2)).translate(0, y, 0);
  return join(
    ...[end, end.clone().rotateY(Math.PI), inside(long, -0.43)].map((piece) => ink(piece, 'liveryA')),
    // The dark between two boards. Longer than a cell, because the boards spread where the strip bends to the other side.
    ink(inside(CELL_LENGTH * 1.25, -0.41), 'plum', { tone: -1 }),
  );
}

/** Takes away the faces that lie within `z`, where nobody can look. */
function openAt(geometry: BufferGeometry, z: number): BufferGeometry {
  const corners = geometry.getAttribute('position');
  const kept = Array.from({ length: corners.count / 3 }, (_, i) => [3 * i, 3 * i + 1, 3 * i + 2])
    .filter((face) => face.some((corner) => corners.getZ(corner) > z + 1e-4));
  return geometry.setIndex(kept.flat()).toNonIndexed();
}

type ByDetail = Record<Detail, LandPool>;
/** Whether copies cast a shadow, or are nothing but a shadow. */
type Shadow = 'also' | 'none' | 'only';

interface LandCopy {
  size?: number;
  turn?: number;
  inkA?: number;
  inkB?: number;
  snow?: boolean;
}

/** Every copy of one thing that belongs to the land itself. One draw call, or two if it casts a shadow as well. */
class LandPool {
  readonly #onStrip = new GrowingAttribute('onStrip', 4);
  readonly #stripBase = new GrowingAttribute('stripBase', 2);
  readonly #livery = new GrowingAttribute('livery', 2);
  readonly #look = new GrowingAttribute('instanceLook', 4);
  readonly #geometry = new InstancedBufferGeometry();
  readonly #mesh: Mesh;
  readonly #onlyShadow: boolean;

  constructor(parent: Object3D, name: string, geometry: BufferGeometry, materials: DrawMaterials, shadow: Shadow) {
    this.#geometry.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) this.#geometry.setAttribute(name, attribute);
    this.#mesh = addToStrip(parent, name, this.#geometry, materials, shadow !== 'none');
    this.#onlyShadow = shadow === 'only';
    if (this.#onlyShadow) onlyCastShadow(this.#mesh, this.#geometry, () => this.#onStrip.count);
  }

  begin(): void {
    for (const attribute of this.#attributes()) attribute.begin();
  }

  add(strip: number, along: number, z: number, { size = 1, turn = 0, inkA = 0, inkB = 0, snow = false }: LandCopy = {}): void {
    this.#onStrip.push(along, z, turn, size);
    this.#stripBase.push(strip, 0);
    this.#livery.push(inkA, inkB);
    this.#look.push(0, snow ? 1 : 0, 0, 0.5);
  }

  end(): void {
    for (const attribute of this.#attributes()) attribute.end(this.#geometry);
    if (!this.#onlyShadow) this.#geometry.instanceCount = this.#onStrip.count;
    this.#mesh.visible = this.#onStrip.count > 0;
  }

  #attributes(): GrowingAttribute[] {
    return [this.#onStrip, this.#stripBase, this.#livery, this.#look];
  }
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
const FURROW = [0.1, -0.42, 0.1];
/** Blank paper has a fold across it every so many cells. Without it nobody sees empty land move. */
const FOLD_EVERY = 4;
const FOLD = [0, -1, 0];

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
  grid(2, ACROSS, (column, row) => ({
    into: column / 2,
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
          position!.setXYZ(v, (into - 0.5) * (CELL_LENGTH + 0.002) + fieldLine(across), height, across * narrow);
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
      for (const slot of changes[number]!) {
        this.#print(number, strip, slot);
        attribute.addUpdateRange((this.#starts[number]! + slot * CELL.length) * 4, CELL.length * 4);
        attribute.needsUpdate = true;
      }
    }
  }

  /** The shape of the sheet never changes, only what is printed on it. */
  #print(number: number, strip: ReadonlyStrip, slot: number): void {
    const attribute = this.#geometry.getAttribute('ink') as BufferAttribute;
    const { grass, snow } = strip.land;
    const field = FIELDS[Math.floor(slot / CELLS_PER_SECTION) % FIELDS.length]!;
    const printed = grass[slot]! > 0 && snow[slot] === 0;
    const top = inkNumber(printed ? field.ink : 'paper');
    const edge = inkNumber(grass[slot]! > 0 ? 'plum' : 'paper');
    const start = this.#starts[number]! + slot * CELL.length;
    const folded = grass[slot] === 0 && slot % FOLD_EVERY === 0;
    for (const [i, { tone, fold, cutEdge }] of CELL.entries()) {
      const chosen = cutEdge ? edge : top;
      const shade = folded ? fold : printed && field.furrowed ? tone : 0;
      attribute.setXYZW(start + i, chosen, 128 + Math.round(shade * 127), chosen, 0);
    }
  }
}
