import type { BuildModel, Model, ModelPart } from './types.ts';

// Adding a model is adding a file. There is no list to edit, so authors never collide.
const files = import.meta.glob<BuildModel>('./**/*.model.ts', { eager: true, import: 'default' });

const builders = new Map<string, BuildModel>();
for (const [path, build] of Object.entries(files)) {
  const id = path.slice(path.lastIndexOf('/') + 1, -'.model.ts'.length);
  if (builders.has(id)) throw new Error(`Two model files are named "${id}"`);
  builders.set(id, build);
}

const built = new Map<string, Model>();

export function modelIds(): string[] {
  return [...builders.keys()].sort();
}

export function hasModel(id: string): boolean {
  return builders.has(id);
}

/**
 * A model and its varieties: `tree` finds tree.model.ts, tree-2.model.ts, tree-3.model.ts and
 * so on. The renderer mixes them, so a new variety is only a new file.
 */
export function varietiesOf(id: string): string[] {
  const variety = new RegExp(`^${id}(-\\d+)?$`);
  return modelIds().filter((other) => variety.test(other));
}

/** Builds a model the first time it is asked for, then returns the same one. */
export function getModel(id: string): Model {
  let model = built.get(id);
  if (!model) {
    const build = builders.get(id);
    if (!build) throw new Error(`No model "${id}". Expected src/models/${id}.model.ts`);
    model = build();
    checkParts(id, model.parts);
    if (model.class === 'scenery') checkGeometry(`Model "${id}", far shape`, model.far);
    built.set(id, model);
  }
  return model;
}

/** Looks a little down at what stands, and up at what hangs, or the boards that it hangs from would hide it. */
const TILT = 14;

/** Where the turntable of the model room starts: with what the model asks for, or else with what suits its class. */
export function firstLookOf(id: string): { turn: number; tilt: number; hanging: boolean; seconds: number } {
  const { class: kind, firstLook } = getModel(id);
  const { hanging = false, seconds = kind === 'machine' ? 2 : 0 } = firstLook ?? {};
  return { turn: firstLook?.turn ?? (kind === 'machine' ? 16 : 44), tilt: firstLook?.tilt ?? (hanging ? -TILT : TILT), hanging, seconds };
}

/** Catches the mistakes that would otherwise show up as a black or missing part. */
function checkParts(id: string, parts: readonly ModelPart[]): void {
  if (parts.length === 0) throw new Error(`Model "${id}" has no parts`);
  const names = new Set<string>();
  for (const part of parts) {
    const label = `Model "${id}", part "${part.name}"`;
    if (names.has(part.name)) throw new Error(`${label}: the name is used twice`);
    if (part.parent !== undefined && !names.has(part.parent)) {
      throw new Error(`${label}: parent "${part.parent}" must be listed before it`);
    }
    checkGeometry(label, part.geometry);
    names.add(part.name);
  }
}

function checkGeometry(label: string, geometry: ModelPart['geometry']): void {
  for (const attribute of ['position', 'normal', 'ink']) {
    if (!geometry.hasAttribute(attribute)) throw new Error(`${label}: no ${attribute} attribute`);
  }
}
