import { MeshDepthMaterial, MeshLambertMaterial } from 'three';
import type { IUniform, Material, WebGLProgramParametersWithUniforms } from 'three';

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
   * itself must have no transform of its own.
   */
  glsl: string;
}

export interface DrawMaterials {
  surface: Material;
  /** For the shadow pass. Null means that the renderer's own will do. */
  shadow: Material | null;
}

/**
 * Every material the game uses. Models pick one by key. Each extra key adds draw calls
 * to every model that mixes it in, so keep the list short.
 *
 * PLACEHOLDER: a neutral matte surface until the art bible sets the style. Whoever
 * replaces it keeps materialFor() and its arguments.
 */
const makers = {
  solid: () => new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
} satisfies Record<string, () => Material>;

export type MaterialKey = keyof typeof makers;

const made = new Map<string, DrawMaterials>();

export function materialFor(key: MaterialKey, placement?: Placement): DrawMaterials {
  const id = `${key}/${placement?.name ?? ''}`;
  let materials = made.get(id);
  if (!materials) {
    materials = placement
      ? { surface: patch(makers[key](), placement), shadow: patch(new MeshDepthMaterial(), placement) }
      : { surface: makers[key](), shadow: null };
    made.set(id, materials);
  }
  return materials;
}

/** Splices a placement into one of three.js's own materials. */
function patch<T extends Material>(material: T, placement: Placement): T {
  material.customProgramCacheKey = () => placement.name;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, placement.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${placement.glsl}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        { vec3 at = position; place(at, objectNormal); }`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = position;
        { vec3 up = vec3(0.0, 1.0, 0.0); place(transformed, up); }`,
      );
  };
  return material;
}
