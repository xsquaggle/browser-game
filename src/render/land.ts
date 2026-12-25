/** What the ground and the things that stand on it both need to know. */
import { Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { MOUNTAIN_WIDTH, STRIP_WIDTH } from '../models/measures.ts';
import { hills } from '../models/parts/hills.ts';
import { mountains } from '../models/parts/mountains.ts';
import type { Relief } from '../models/parts/relief.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, cellCount, nextRandom, placeOf } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import type { InkName } from '../techart/style/inks.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres across a strip. The mountains behind the main one ride on a narrower strip. */
export function stripWidth(id: string): number {
  return id === 'far' ? MOUNTAIN_WIDTH : STRIP_WIDTH;
}

/** What raised ground looks like on a strip. */
export function reliefOf(id: string): Relief {
  return id === 'far' ? mountains : hills;
}

/** Cells from the middle of a hill to where it certainly ends. */
export const HILL_REACH = 6;

export interface Hill {
  /** Which landform of the strip's relief. */
  shape: number;
  /** Metres from the middle of the strip. */
  across: number;
  size: number;
  /** Turned half round, so that one shape has two outlines. */
  turned: boolean;
  inks: readonly [InkName, InkName];
}

const NO_HILLS: readonly Hill[] = [];

/** The hills whose middle lies on this cell. What they look like follows from its seed. */
export function hillsOn(strip: ReadonlyStrip, slot: number): readonly Hill[] {
  const raised = strip.land.ground[slot]!;
  if (raised === 0) return NO_HILLS;
  const cell = slot % CELLS_PER_SECTION;
  const rises = reliefOf(strip.id).rises.filter((rise) => rise.cell === cell);
  if (rises.length === 0) return NO_HILLS;
  const random = { random: strip.land.seed[slot]! * 8 + 5 };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(nextRandom(random) * list.length)]!;
  const section = Math.floor(slot / CELLS_PER_SECTION);
  return rises.map(({ across, shapes, dealt, fields }) => ({
    shape: dealt ? shapes[section % shapes.length]! : pick(shapes),
    // Those that are dealt out in turn join up with their neighbours.
    across: dealt ? across : across + (nextRandom(random) - 0.5) * 0.3,
    size: raised / 100,
    turned: nextRandom(random) < 0.5,
    inks: pick(fields),
  }));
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
  const { landforms } = reliefOf(strip.id);
  for (let slot = middle - HILL_REACH; slot <= middle + HILL_REACH; slot++) {
    for (const { shape, across: z, size, turned } of hillsOn(strip, (slot + cells) % cells)) {
      // Slots count backwards along the strip.
      const ahead = (slot - 0.5 - at) * CELL_LENGTH;
      const scale = turned ? -1 / size : 1 / size;
      height = Math.max(height, size * landforms[shape]!.height(ahead * scale, (across - z) * scale));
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

export function addToStrip(parent: Object3D, geometry: BufferGeometry, { surface, shadow }: DrawMaterials, castsShadow = true): Mesh {
  const mesh = new Mesh(geometry, surface);
  if (shadow) mesh.customDepthMaterial = shadow;
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  // The shader decides where this is, so three.js cannot know whether it is in view.
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
