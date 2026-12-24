import type { BuildModel, ModelPart } from './types.ts';

// Adding a model is adding a file. There is no list to edit, so authors never collide.
const files = import.meta.glob<BuildModel>('./**/*.model.ts', { eager: true, import: 'default' });

const builders = new Map<string, BuildModel>();
for (const [path, build] of Object.entries(files)) {
  const id = path.slice(path.lastIndexOf('/') + 1, -'.model.ts'.length);
  if (builders.has(id)) throw new Error(`Two model files are named "${id}"`);
  builders.set(id, build);
}

const built = new Map<string, readonly ModelPart[]>();

export function modelIds(): string[] {
  return [...builders.keys()].sort();
}

/** Builds a model the first time it is asked for, then returns the same parts. */
export function getModel(id: string): readonly ModelPart[] {
  let parts = built.get(id);
  if (!parts) {
    const build = builders.get(id);
    if (!build) throw new Error(`No model "${id}". Expected src/models/${id}.model.ts`);
    parts = build();
    checkParts(id, parts);
    built.set(id, parts);
  }
  return parts;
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
    for (const attribute of ['position', 'normal', 'color']) {
      if (!part.geometry.hasAttribute(attribute)) throw new Error(`${label}: no ${attribute} attribute`);
    }
    names.add(part.name);
  }
}
