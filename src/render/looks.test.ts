import { describe, expect, it } from 'vitest';
import type { ManifestEntry } from '../content/schema.ts';
import { lookOf } from './looks.ts';

const entry = (id: string, kind: ManifestEntry['kind'], fields: Partial<ManifestEntry> = {}): ManifestEntry => ({
  id, kind, name: null, description: null, design: null, introducedBy: null,
  model: null, animation: null, icon: null, sound: null, ...fields,
});

describe('the look of something without a model yet', () => {
  const entries = [
    entry('planter', 'machine', { design: { strikeAt: 0.25 } }),
    entry('tree', 'resource', { design: { setSeconds: 10 } }),
    entry('grass', 'resource'),
  ];

  it('is a test shape, with the moment of contact from its design numbers', () => {
    expect(lookOf('planter', entries)).toEqual({ model: 'test-machine', animation: 'test-machine', strikeAt: 0.25 });
    expect(lookOf('tree', entries)).toEqual({ model: 'test-tree', animation: null, strikeAt: 0 });
  });

  it('is an error if nothing can stand in, or if the manifest does not know it', () => {
    expect(() => lookOf('grass', entries)).toThrow('no model yet');
    expect(() => lookOf('windmill', entries)).toThrow('not in the content manifest');
  });
});

it('comes from the manifest once a model is named there', () => {
  const entries = [entry('planter', 'machine', { model: 'planter', design: { strikeAt: 0.25 } })];
  expect(lookOf('planter', entries)).toEqual({ model: 'planter', animation: null, strikeAt: 0.25 });
});
