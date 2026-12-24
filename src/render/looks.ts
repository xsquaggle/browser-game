import { manifest } from '../content/manifest.ts';

export interface Look {
  model: string;
  animation: string | null;
}

/** PLACEHOLDER: these kinds have no manifest entry yet. Delete along with them. */
const TEST_LOOKS: Readonly<Record<string, Look>> = {
  'test-machine': { model: 'test-machine', animation: 'test-machine' },
  tree: { model: 'test-tree', animation: null },
};

/** Which model and animation the manifest gives to a machine or a thing that stands on land. */
export function lookOf(kind: string): Look {
  const entry = manifest.find((e) => e.id === kind);
  if (!entry) {
    const test = TEST_LOOKS[kind];
    if (test) return test;
    throw new Error(`"${kind}" is in the simulation but not in the content manifest`);
  }
  if (typeof entry.model !== 'string') throw new Error(`Manifest entry "${kind}" has no model yet`);
  return {
    model: entry.model,
    animation: typeof entry.animation === 'string' ? entry.animation : null,
  };
}

/** The same, starting from a model id. A model with no use yet simply stands still. */
export function lookForModel(model: string): Look {
  const entry = manifest.find((e) => e.model === model);
  if (entry) return lookOf(entry.id);
  return Object.values(TEST_LOOKS).find((look) => look.model === model) ?? { model, animation: null };
}
