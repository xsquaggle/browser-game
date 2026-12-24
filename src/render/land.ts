/** What the ground and the things that stand on it both need to know. */
import { Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { HILL, STRIP_WIDTH } from '../models/measures.ts';
import { cellCount, placeOf } from '../sim/index.ts';
import type { DeepReadonly, Strip } from '../sim/index.ts';
import type { DrawMaterials } from '../techart/materials.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres across a strip. */
export function stripWidth(_id: string): number {
  return STRIP_WIDTH;
}

/** Height at the front edge of a cell, halfway to the next one, so that neighbours join. */
export function groundHeight(strip: ReadonlyStrip, slot: number): number {
  const cells = cellCount(strip);
  const here = strip.land.ground[slot % cells]!;
  // Slots count backwards along the strip: the slot below lies one place ahead.
  const ahead = strip.land.ground[(slot - 1 + cells) % cells]!;
  return ((here + ahead) / 200) * HILL;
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
