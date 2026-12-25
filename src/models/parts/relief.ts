/** What the raised ground of a strip is made of: shapes, and where in a section they may stand. */
import type { BufferGeometry } from 'three';
import type { InkName } from '../../techart/style/inks.ts';

/** Close to the camera, and beyond NEAR_DISTANCE in render/near-sections.ts. Both have the same outline. */
export type Detail = 'near' | 'far';

/** One hill or mountain. The renderer draws all its copies at once, curled around the wheels. */
export interface Landform {
  /** Metres above flat ground at a spot measured from its middle, or 0 beside it. */
  height(x: number, z: number): number;
  /** Before any grass, in the two inks of `Relief.paper`. One geometry for both details means that it is drawn in one go. */
  bare(detail: Detail): BufferGeometry;
  /** The same outline once grass is on it. `liveryA` and `liveryB` are the inks of its fields. */
  grassed(detail: Detail): BufferGeometry;
  /** False if its faces are so flat to the light that its own shadow would leave specks on them. */
  castsShadow?: false;
}

/** A place for a landform. It belongs to one cell of the section, and is there if that cell is raised. */
export interface Rise {
  /** Which cell of the section, 0 to 7. The middle stands on the middle of the cell. */
  cell: number;
  /** Metres from the middle of the strip, towards the audience. */
  across: number;
  /** Which landforms may stand here. A copy may be turned half round. */
  shapes: readonly number[];
  /** Taken in turn from section to section instead of at random, so that no two neighbours are alike, and all in one line. */
  dealt?: true;
  /** The two inks of its fields, one pair picked for each copy. */
  fields: readonly (readonly [InkName, InkName])[];
}

/** Where one kind of thing stands across the strip, and how large. */
export interface Stand {
  /** How close together, compared with lanes that fill the strip from edge to edge. */
  squeeze: number;
  /** Metres towards the audience. */
  across: number;
  /** Compared with the model. */
  size: number;
}

/** How one strip is raised, and what stands where on it. Nothing reaches further than HILL_REACH in render/land.ts. */
export interface Relief {
  landforms: readonly Landform[];
  rises: readonly Rise[];
  /** What bare land is made of, and what shows where its folds are rubbed. */
  paper: readonly [land: InkName, rubbed: InkName];
  /** Where things stand on flat ground and on raised ground. */
  stands: Record<'flat' | 'raised', Record<'tree' | 'house' | 'sheep', Stand>>;
}
