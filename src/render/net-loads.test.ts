import { BoxGeometry, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { THINGS, stateWith } from '../sim/index.ts';
import type { Thing } from '../sim/index.ts';
import { NetLoads } from './net-loads.ts';
import { modelsOf } from './varieties.ts';

describe('what lies in the nets of a loaded game', () => {
  it('is always something that has a model', () => {
    const { strips } = structuredClone(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [], mountains: [] }));
    for (const { nets } of strips) for (const thing of THINGS) nets[thing].fill(4);
    const shown = new Map<Thing, Set<number>>(THINGS.map((thing) => [thing, new Set()]));
    const loads = new NetLoads(new Object3D(), (thing, variety) => {
      shown.get(thing)!.add(variety);
      return new BoxGeometry();
    });
    loads.sync(strips, 0);
    for (const [thing, varieties] of shown) {
      expect(varieties.size, thing).toBeGreaterThan(1);
      for (const variety of varieties) expect(modelsOf(thing), thing).toHaveProperty(String(variety));
    }
  });
});
