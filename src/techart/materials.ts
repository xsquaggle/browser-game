import { MeshLambertMaterial } from 'three';
import type { Material } from 'three';

/**
 * Every material the game uses. Models pick one by key, so a change of style happens
 * here and reaches everything. Each extra key can add a draw call to every model that
 * mixes it in, so keep the list short.
 *
 * PLACEHOLDER: a neutral matte surface until the art bible sets the style.
 */
export const materials = {
  solid: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
} satisfies Record<string, Material>;

export type MaterialKey = keyof typeof materials;
