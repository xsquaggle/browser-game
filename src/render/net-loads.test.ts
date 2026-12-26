import { BoxGeometry, InstancedMesh, Matrix4, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { THINGS, stateWith } from '../sim/index.ts';
import type { Thing } from '../sim/index.ts';
import { NetLoads } from './net-loads.ts';
import { worksOf } from './works.ts';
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

describe('what is falling', () => {
  const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
  const { y } = worksOf(state).stage;
  const geometry = new BoxGeometry();
  const at = (height: number) => ({ geometry, at: new Matrix4().makeTranslation(3, height, 0) });
  const strips = structuredClone(state.strips);
  for (const { nets } of strips) for (const thing of THINGS) nets[thing].fill(0);
  strips[0]!.nets.sheep[2] = 1;

  /** How many copies the only pool draws, and how many of them cast a shadow. */
  function drawn(falling: ReturnType<typeof at>[]) {
    const parent = new Object3D();
    new NetLoads(parent, () => geometry).sync(strips, 0, [], falling);
    const [mesh, ...others] = parent.children as InstancedMesh[];
    expect(others).toEqual([]);
    const { count } = mesh!;
    mesh!.onBeforeShadow(...([] as unknown as Parameters<InstancedMesh['onBeforeShadow']>));
    return { count, casting: mesh!.count };
  }

  it('is drawn together with what lies in the nets', () => {
    expect(drawn([]).count).toBe(1);
    expect(drawn([at(y - 8), at(y - 9)]).count).toBe(3);
  });

  it('casts a shadow only up in the sun', () => {
    expect(drawn([at(y - 8), at(y - 9)]).casting).toBe(0);
    expect(drawn([at(y + 1), at(y - 9)]).casting).toBe(1);
  });
});
