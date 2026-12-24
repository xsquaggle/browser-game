import type { BufferGeometry, Euler, Vector3 } from 'three';
import type { MaterialKey } from '../techart/materials.ts';

/**
 * One rigid piece of a model. The renderer draws each part of a model as a single
 * instanced mesh, so a part costs one draw call however many copies are on screen.
 * Merge everything that shares a material and moves together into one part.
 */
export interface ModelPart {
  /** Unique within the model. Animations refer to parts by this name. */
  name: string;
  /**
   * Indexed or not, with `position`, `normal` and `ink` (see ink() in kit.ts). The origin is
   * the point the part rotates around.
   */
  geometry: BufferGeometry;
  material: MaterialKey;
  /** Rest position of the part's origin, relative to its parent. */
  position?: Vector3;
  rotation?: Euler;
  /** A part listed earlier that this one is attached to and moves with. */
  parent?: string;
}

/**
 * A model is a file `src/models/<id>.model.ts` whose default export builds it. The
 * file name is the id used by the manifest, the gallery and the screenshot script.
 *
 * World units: +Y is up, the model stands on y = 0, centred on x = z = 0, and faces +X.
 */
export type BuildModel = () => ModelPart[];
