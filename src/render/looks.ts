import { manifest } from '../content/manifest.ts';
import type { ManifestEntry } from '../content/schema.ts';
import { hasModel } from '../models/registry.ts';
import { hasAnimation } from '../techart/animation.ts';

export interface Look {
  model: string;
  animation: string | null;
  /** The fraction of a cell at which its tool touches the land. A design number. */
  strikeAt: number;
}

const NO_MOVEMENT = { animation: null, strikeAt: 0 };
const TEST_MACHINE: Look = { model: 'test-machine', animation: 'test-machine', strikeAt: 0 };

/** PLACEHOLDER: what stands in until somebody has made the model. Delete once every entry does. */
const TEST_LOOKS: Readonly<Record<string, Look>> = {
  'test-machine': TEST_MACHINE,
  tree: { model: 'test-tree', ...NO_MOVEMENT },
  house: { model: 'test-tree', ...NO_MOVEMENT },
  sheep: { model: 'sheep', ...NO_MOVEMENT },
};

/** What the manifest says of how a machine, or a thing that stands on land, looks and moves. */
export function lookOf(kind: string, entries: readonly ManifestEntry[] = manifest): Look {
  const entry = entries.find((e) => e.id === kind);
  const test = TEST_LOOKS[kind] ?? (entry?.kind === 'machine' ? TEST_MACHINE : undefined);
  if (!entry) {
    if (test) return test;
    throw new Error(`"${kind}" is in the simulation but not in the content manifest`);
  }
  const strikeAt = entry.design && 'strikeAt' in entry.design ? entry.design['strikeAt'] : 0;
  const design = { strikeAt: typeof strikeAt === 'number' ? strikeAt : 0 };
  if (typeof entry.model !== 'string' || !hasModel(entry.model)) {
    if (test) return { ...test, ...design };
    throw new Error(`Manifest entry "${kind}" has no model yet`);
  }
  return {
    model: entry.model,
    animation: typeof entry.animation === 'string' && hasAnimation(entry.animation) ? entry.animation : null,
    ...design,
  };
}

/** The same, starting from a model id. Without an entry it moves if an animation has its name, or that of its first variety. */
export function lookForModel(model: string): Look {
  const entry = manifest.find((e) => e.model === model);
  if (entry) return lookOf(entry.id);
  const first = model.replace(/-\d+$/, '');
  return Object.values(TEST_LOOKS).find((look) => look.model === model) ?? {
    model,
    animation: hasAnimation(model) ? model : hasAnimation(first) ? first : null,
    strikeAt: 0,
  };
}
