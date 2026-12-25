import { describe, expect, it } from 'vitest';
import type { ManifestEntry } from '../content/schema.ts';
import { lookOf } from './looks.ts';

const entry = (id: string, kind: ManifestEntry['kind'], fields: Partial<ManifestEntry> = {}): ManifestEntry => ({
  id, kind, name: null, description: null, design: null, introducedBy: null,
  model: id, animation: id, icon: id, sound: id, ...fields,
});

describe('the look of something without a model yet', () => {
  const entries = [
    entry('test-nothing', 'machine', { design: { strikeAt: 0.25 } }),
    entry('tree', 'resource', { model: 'test-nothing', design: { setSeconds: 10 } }),
    entry('grass', 'resource', { model: { notNeeded: 'It is part of the land.' } }),
  ];

  it('is a test shape, with the moment of contact from its design numbers', () => {
    expect(lookOf('test-nothing', entries)).toEqual({ model: 'test-machine', animation: 'test-machine', strikeAt: 0.25 });
    expect(lookOf('tree', entries)).toEqual({ model: 'test-tree', animation: null, strikeAt: 0 });
  });

  it('is an error if nothing can stand in, or if the manifest does not know it', () => {
    expect(() => lookOf('grass', entries)).toThrow('no model yet');
    expect(() => lookOf('windmill', entries)).toThrow('not in the content manifest');
  });
});

it('comes from the files that the manifest names, once they exist', () => {
  const entries = [
    entry('crimper', 'machine', { design: { strikeAt: 0.25 } }),
    entry('crank', 'machine', { model: 'crimper', animation: 'test-nothing' }),
  ];
  expect(lookOf('crimper', entries)).toEqual({ model: 'crimper', animation: 'crimper', strikeAt: 0.25 });
  expect(lookOf('crank', entries)).toEqual({ model: 'crimper', animation: null, strikeAt: 0 });
});
