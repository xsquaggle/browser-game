import { manifest } from '../content/manifest.ts';
import { hasAnimation } from '../techart/animation.ts';

export interface Look {
  model: string;
  animation: string | null;
  /** The fraction of a cell at which its tool touches the land. A design number. */
  strikeAt: number;
}

/** PLACEHOLDER: these kinds have no manifest entry yet. Delete along with them. */
const TEST_LOOKS: Readonly<Record<string, Look>> = {
  'test-machine': { model: 'test-machine', animation: 'test-machine', strikeAt: 0 },
  tree: { model: 'test-tree', animation: null, strikeAt: 0 },
  house: { model: 'test-tree', animation: null, strikeAt: 0 },
  sheep: { model: 'test-tree', animation: null, strikeAt: 0 },
};

/** What the manifest says of how a machine, or a thing that stands on land, looks and moves. */
export function lookOf(kind: string): Look {
  const entry = manifest.find((e) => e.id === kind);
  if (!entry) {
    const test = TEST_LOOKS[kind];
    if (test) return test;
    throw new Error(`"${kind}" is in the simulation but not in the content manifest`);
  }
  if (typeof entry.model !== 'string') throw new Error(`Manifest entry "${kind}" has no model yet`);
  const strikeAt = entry.design && 'strikeAt' in entry.design ? entry.design['strikeAt'] : 0;
  return {
    model: entry.model,
    animation: typeof entry.animation === 'string' ? entry.animation : null,
    strikeAt: typeof strikeAt === 'number' ? strikeAt : 0,
  };
}

/** The same, starting from a model id. A model with no use yet moves if an animation has its name. */
export function lookForModel(model: string): Look {
  const entry = manifest.find((e) => e.model === model);
  if (entry) return lookOf(entry.id);
  return Object.values(TEST_LOOKS).find((look) => look.model === model) ?? {
    model,
    animation: hasAnimation(model) ? model : null,
    strikeAt: 0,
  };
}
