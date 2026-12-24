/** What the ground and the things that stand on it both need to know. */
import { Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { MOUNTAIN_WIDTH, STRIP_WIDTH } from '../models/measures.ts';
import { HILL_ROWS, hillHeight } from '../models/parts/hills.ts';
import { CELL_LENGTH, cellCount, nextRandom, placeOf } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { DrawMaterials } from '../techart/materials.ts';
import type { InkName } from '../techart/style/inks.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres across a strip. The mountains behind the main one ride on a narrower strip. */
export function stripWidth(id: string): number {
  return id === 'far' ? MOUNTAIN_WIDTH : STRIP_WIDTH;
}

/** Cells between two hills of a row: one lobe of the Crimper. */
const HILL_PITCH = 4;
/** Cells from the middle of a hill to where it certainly ends. */
export const HILL_REACH = 5;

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

export interface Hill {
  row: number;
  shape: number;
  size: number;
  inks: readonly [InkName, InkName];
}

const NO_HILLS: readonly Hill[] = [];

/** The hills whose middle lies on this cell. What they look like follows from its seed. */
export function hillsOn(strip: ReadonlyStrip, slot: number): readonly Hill[] {
  const raised = strip.land.ground[slot]!;
  if (raised === 0 || slot % 2 !== 0) return NO_HILLS;
  const random = { random: strip.land.seed[slot]! * 8 + 5 };
  return HILL_ROWS.flatMap(({ offset, shapes }, row) => {
    if (slot % HILL_PITCH !== offset) return [];
    const shape = Math.floor(nextRandom(random) * shapes.length);
    const size = (raised / 100) * (0.8 + nextRandom(random) * 0.2);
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
  const narrow = stripWidth(strip.id) / STRIP_WIDTH;
  for (let slot = middle - HILL_REACH; slot <= middle + HILL_REACH; slot++) {
    for (const { row, shape, size } of hillsOn(strip, (slot + cells) % cells)) {
      const { across: z, shapes } = HILL_ROWS[row]!;
      // Slots count backwards along the strip.
      const ahead = (slot - 0.5 - at) * CELL_LENGTH;
      height = Math.max(height, size * hillHeight(shapes[shape]!, ahead / size, (across - z * narrow) / size));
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

export function addToStrip(parent: Object3D, geometry: BufferGeometry, { surface, shadow }: DrawMaterials): Mesh {
  const mesh = new Mesh(geometry, surface);
  if (shadow) mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  // The shader decides where this is, so three.js cannot know whether it is in view.
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
