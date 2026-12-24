import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferGeometry } from 'three';
import type { Mesh, Object3D } from 'three';
import { block, ink } from '../models/kit.ts';
import { HILL_ROWS, hillGeometry, hillHeight } from '../models/parts/hills.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, cellCount, nextRandom, placeOf } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import { materialFor } from '../techart/materials.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import { inkNumber } from '../techart/style/inks.ts';
import type { InkName } from '../techart/style/inks.ts';
import { GrowingAttribute, addToStrip } from './strip-mesh.ts';
import type { StripPlacement } from './strip-placement.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres across the strip. */
export const STRIP_WIDTH = 6;
const HALF = STRIP_WIDTH / 2;
/** Cells between two hills of a row: one lobe of the Crimper. */
const HILL_PITCH = 4;
/** Cells from the middle of a hill to where it certainly ends. */
const HILL_REACH = 5;

/** Fields next to each other never share an ink, so their hedge line always shows. */
const FIELDS: readonly { ink: InkName; furrowed: boolean }[] = [
  { ink: 'meadow', furrowed: false },
  { ink: 'wheat', furrowed: true },
  { ink: 'lime', furrowed: false },
  { ink: 'meadow', furrowed: false },
  { ink: 'lime', furrowed: true },
];
/** The two fields that meet on a hill. */
const HILL_INKS: readonly (readonly [InkName, InkName])[] = [
  ['meadow', 'lime'],
  ['lime', 'meadow'],
  ['meadow', 'wheat'],
  ['wheat', 'lime'],
  ['meadow', 'meadow'],
  ['lime', 'wheat'],
  ['meadow', 'lime'],
];

interface Hill {
  row: number;
  shape: number;
  size: number;
  inks: readonly [InkName, InkName];
}

const NO_HILLS: readonly Hill[] = [];

/** The hills whose middle lies on this cell. What they look like follows from its seed. */
function hillsOn(strip: ReadonlyStrip, slot: number): readonly Hill[] {
  const raised = strip.land.ground[slot]!;
  if (raised === 0 || slot % 2 !== 0) return NO_HILLS;
  const random = { random: strip.land.seed[slot]! * 8 + 5 };
  return HILL_ROWS.flatMap(({ offset, shapes }, row) => {
    if (slot % HILL_PITCH !== offset) return [];
    const shape = Math.floor(nextRandom(random) * shapes.length);
    const size = (raised / 100) * (0.88 + nextRandom(random) * 0.24);
    return [{ row, shape, size, inks: HILL_INKS[Math.floor(nextRandom(random) * HILL_INKS.length)]! }];
  });
}

/**
 * Metres from flat ground to the surface, hills included. `at` counts in slots like the
 * attribute `onStrip`: the slot minus how far into the cell. Use it for all that stands
 * on land.
 */
export function landHeight(strip: ReadonlyStrip, at: number, across: number): number {
  const cells = cellCount(strip);
  let height = 0;
  const middle = Math.round(at);
  for (let slot = middle - HILL_REACH; slot <= middle + HILL_REACH; slot++) {
    for (const { row, shape, size } of hillsOn(strip, (slot + cells) % cells)) {
      const { across: z, shapes } = HILL_ROWS[row]!;
      // Slots count backwards along the strip.
      const ahead = (slot - 0.5 - at) * CELL_LENGTH;
      height = Math.max(height, size * hillHeight(shapes[shape]!, ahead / size, (across - z) / size));
    }
  }
  return height;
}

/**
 * While a strip is open its last cell runs into the roll on its way to being wiped, so
 * nothing that stands on it is drawn.
 */
export function isHidden(strip: ReadonlyStrip, slot: number): boolean {
  return !strip.joined && placeOf(strip, slot) >= cellCount(strip) - 1;
}

/** The surface of every strip: a printed sheet on wooden slats, with hills on top. */
export class Ground {
  readonly #sheet: Sheet;
  readonly #slats: LandPool;
  readonly #hills: LandPool[][];

  constructor(parent: Object3D, placement: StripPlacement) {
    this.#sheet = new Sheet(parent, materialFor('solid', placement));
    const slat = block(CELL_LENGTH - 0.07, 0.14, STRIP_WIDTH + 0.3, { bevel: 0.03 }).translate(0, -0.34, 0);
    this.#slats = new LandPool(parent, ink(slat, 'timber'), materialFor('solid', placement));
    this.#hills = HILL_ROWS.map(({ shapes }) =>
      shapes.map((shape) => new LandPool(parent, hillGeometry(shape), materialFor('solid', placement.bent))),
    );
  }

  /** After a strip was added, spliced into another path or loaded. */
  rebuild(strips: readonly ReadonlyStrip[]): void {
    this.#sheet.rebuild(strips);
    this.#slats.begin();
    for (const [index, strip] of strips.entries()) {
      for (let slot = 0; slot < cellCount(strip); slot++) this.#slats.add(index, slot - 0.5, strip.path.z);
    }
    this.#slats.end();
    this.#raise(strips);
  }

  update(strips: readonly ReadonlyStrip[], changes: readonly (readonly number[])[]): void {
    this.#sheet.update(strips, changes);
    // On an open strip a hill disappears into the roll at every step, changed or not.
    if (changes.some((slots) => slots.length > 0) || strips.some((strip) => !strip.joined)) this.#raise(strips);
  }

  #raise(strips: readonly ReadonlyStrip[]): void {
    const pools = this.#hills.flat();
    for (const pool of pools) pool.begin();
    for (const [index, strip] of strips.entries()) {
      for (let slot = 0; slot < cellCount(strip); slot += 2) {
        if (isHidden(strip, slot)) continue;
        const { grass, snow } = strip.land;
        for (const { row, shape, size, inks } of hillsOn(strip, slot)) {
          const [a, b] = grass[slot]! > 0 ? inks : (['paper', 'paper'] as const);
          const z = strip.path.z + HILL_ROWS[row]!.across;
          this.#hills[row]![shape]!.add(index, slot - 0.5, z, size, inkNumber(a), inkNumber(b), snow[slot]! > 0 ? 1 : 0);
        }
      }
    }
    for (const pool of pools) pool.end();
  }
}

/** Every copy of one thing that belongs to the land itself. One draw call. */
class LandPool {
  readonly #onStrip = new GrowingAttribute(4);
  readonly #stripBase = new GrowingAttribute(2);
  readonly #livery = new GrowingAttribute(2);
  readonly #look = new GrowingAttribute(4);
  readonly #geometry = new InstancedBufferGeometry();
  readonly #mesh: Mesh;

  constructor(parent: Object3D, geometry: BufferGeometry, materials: DrawMaterials) {
    this.#geometry.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) this.#geometry.setAttribute(name, attribute);
    this.#mesh = addToStrip(parent, this.#geometry, materials);
  }

  begin(): void {
    for (const attribute of [this.#onStrip, this.#stripBase, this.#livery, this.#look]) attribute.begin();
  }

  add(strip: number, along: number, z: number, size = 1, inkA = 0, inkB = 0, snow = 0): void {
    this.#onStrip.push(along, z, 0, size);
    this.#stripBase.push(strip, 0);
    this.#livery.push(inkA, inkB);
    this.#look.push(0, snow, 0, 0.5);
  }

  end(): void {
    this.#onStrip.end(this.#geometry, 'onStrip');
    this.#stripBase.end(this.#geometry, 'stripBase');
    this.#livery.end(this.#geometry, 'livery');
    this.#look.end(this.#geometry, 'instanceLook');
    this.#geometry.instanceCount = this.#onStrip.count;
    this.#mesh.visible = this.#onStrip.count > 0;
  }
}

/** Lines between fields run in a curve across the strip, never straight. In cells. */
const hedge = (across: number): number => (Math.sin(across * 0.8 + 0.6) * 0.6 + across * 0.12) / CELL_LENGTH;

interface SheetVertex {
  /** How far into the cell, 0 at the rear edge to 1 at the front. */
  into: number;
  height: number;
  across: number;
  normal: readonly [number, number, number];
  tone: number;
  cutEdge: boolean;
}

const ACROSS = 8;
const FURROW = [0.1, -0.42, 0.1];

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
    cutEdge: false,
  }));
  for (const side of [1, -1]) {
    grid(1, 1, (column, row) => ({
      into: side > 0 ? column : 1 - column,
      height: row === 0 ? 0 : -0.16,
      across: side * HALF,
      normal: [0, 0, side],
      tone: 0,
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
    addToStrip(parent, this.#geometry, materials);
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
      for (let slot = 0; slot < cellCount(strip); slot++) {
        for (const [i, { into, height, across, normal: facing }] of CELL.entries()) {
          const v = this.#starts[number]! + slot * CELL.length + i;
          position!.setXYZ(v, 0, height, across);
          normal!.setXYZ(v, ...facing);
          onStrip!.setXYZW(v, slot - into - hedge(across), strip.path.z, 0, 1);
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
    for (const [i, { tone, cutEdge }] of CELL.entries()) {
      const chosen = cutEdge ? edge : top;
      const furrow = printed && field.furrowed ? tone : 0;
      attribute.setXYZW(start + i, chosen, 128 + Math.round(furrow * 127), chosen, 0);
    }
  }
}
