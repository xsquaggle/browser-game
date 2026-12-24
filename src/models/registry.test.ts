import { describe, expect, it } from 'vitest';
import { getModel, modelIds } from './registry.ts';

describe.each(modelIds())('model %s', (id) => {
  // getModel() itself checks part names, parents and vertex attributes.
  it('builds, with every vertex at a real position', () => {
    for (const { name, geometry } of getModel(id)) {
      const { array } = geometry.getAttribute('position');
      expect(array.length, name).toBeGreaterThan(0);
      expect(Array.from(array).every(Number.isFinite), name).toBe(true);
    }
  });
});
