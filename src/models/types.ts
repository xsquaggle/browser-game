/**
 * What a model file hands over. "Models" in docs/technical.md explains the rules, with an
 * example of each class. registry.test.ts checks what can be checked.
 */
import type { BufferGeometry, Euler, Vector3 } from 'three';
import type { MaterialKey } from '../techart/materials.ts';

/**
 * One rigid piece of a model. Each part is drawn as a single instanced mesh, so it costs
 * one draw call, and one more for its shadow, however many copies are on screen. Merge
 * everything that shares a material and moves together into one part.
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
  /** Set to false for small detail whose shadow nobody would miss. Saves a draw call. */
  castsShadow?: boolean;
}

/**
 * How the model room shows a model until the player takes hold of it. Write one only if the usual start does not suit
 * the model: a machine starts from the left with its drum in sight, and everything else with its front to the player.
 */
export interface FirstLook {
  /** Degrees on the turntable, as in `npm run shots:model`. */
  turn?: number;
  /** Degrees that the camera looks down from. Less than 0 looks up. */
  tilt?: number;
  /** For what is only ever used hanging. `turn` and `tilt` are then those of the hanging model. */
  hanging?: true;
  /** Seconds into its movement. A machine has begun two seconds before, so that its rest is seen from in front. */
  seconds?: number;
  /** A part that travels. The table goes along with it, so that it stays where it is and the rest goes by. */
  follow?: string;
  /** Parts that may run out of the picture, such as the chain that a piece hangs from. The rest fills it. */
  beside?: readonly string[];
  /** Parts that are not shown, because they would hide the rest. */
  without?: readonly string[];
  /** It stands still, because its movement says nothing on a table. */
  still?: true;
}

interface Shown {
  firstLook?: FirstLook;
}

/** Fills one bay and works on the land going through it. Placed by the player. */
export interface MachineModel extends Shown {
  class: 'machine';
  /** Without the peg drum and the work lamp. The renderer adds those, see FITTINGS. */
  parts: readonly ModelPart[];
}

/** Stands on the land and travels with it, right way up or not. Drawn by the hundred. */
export interface SceneryModel extends Shown {
  class: 'scenery';
  /** One part only. The renderer makes it pop up, wobble, tip over and fall. */
  parts: readonly [ModelPart];
  /**
   * The same silhouette and colors in very few triangles. Stands in for the model from far
   * away, and in every shadow.
   */
  far: BufferGeometry;
}

/** Everything else: wheels, the train, the building. The renderer knows where each belongs. */
export interface FixtureModel extends Shown {
  class: 'fixture';
  parts: readonly ModelPart[];
  /** For fixtures that come in numbers, such as people: the same outline, in one cheap piece. */
  far?: BufferGeometry;
}

/**
 * Something the player bolts onto a machine to change what it does. Its origin is the machine's, so
 * one model fits every sill.
 */
export interface FittingModel extends Shown {
  class: 'fitting';
  parts: readonly ModelPart[];
}

export type Model = MachineModel | SceneryModel | FixtureModel | FittingModel;

/**
 * A model is a file `src/models/<id>.model.ts` whose default export builds it. The file
 * name is the id used by the manifest, the gallery and the screenshot script.
 *
 * World units: +Y is up, the model stands on y = 0, centred on x = z = 0. +X is the way
 * the strip travels and +Z is towards the audience. src/models/measures.ts has the sizes.
 */
export type BuildModel = () => Model;
