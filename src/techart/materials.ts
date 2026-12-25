import type { IUniform, Material } from 'three';
import { createGhostMaterial, createHallMaterial, createPosterMaterial, createPosterShadowMaterial } from './style/poster-material.ts';

/**
 * A way of putting vertices somewhere other than where their mesh is. The surface and
 * its shadow both use it, so they cannot drift apart.
 */
export interface Placement {
  /** Tells compiled shaders apart. */
  name: string;
  uniforms: Record<string, IUniform>;
  /**
   * GLSL that declares the uniforms and attributes it needs and defines
   * `void place(inout vec3 position, inout vec3 normal)`. It is given the vertex in
   * model space and leaves it in world space, before the view transform. The mesh
   * itself must have no transform of its own. It may also set `placedHighlight`, a global
   * from 0 to 1, to print the vertex like a chosen thing.
   */
  glsl: string;
}

export interface DrawMaterials {
  surface: Material;
  /** For the shadow pass. Null means that the renderer's own will do. */
  shadow: Material | null;
}

/**
 * Models use `solid`, all of them but the building. A second material needs a reason: each extra key
 * adds draw calls to every model that mixes it in. `hall` is `solid` with moonlight on it, for the parts
 * of the shed itself. `ghost` is for the renderer's placement preview.
 */
const makers = {
  solid: (placement?: Placement) => createPosterMaterial(placement),
  hall: (placement?: Placement) => createHallMaterial(placement),
  ghost: (placement?: Placement) => createGhostMaterial(placement),
} satisfies Record<string, (placement?: Placement) => Material>;

export type MaterialKey = keyof typeof makers;

const made = new Map<string, DrawMaterials>();

export function materialFor(key: MaterialKey, placement?: Placement): DrawMaterials {
  const id = `${key}/${placement?.name ?? ''}`;
  let materials = made.get(id);
  if (!materials) {
    materials = { surface: makers[key](placement), shadow: placement ? createPosterShadowMaterial(placement) : null };
    made.set(id, materials);
  }
  return materials;
}
