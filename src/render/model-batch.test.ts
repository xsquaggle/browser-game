import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { getModel } from '../models/registry.ts';
import { idleInput } from './motion.ts';
import { ModelBatch, isSameShape } from './model-batch.ts';

describe('two parts have the same shape', () => {
  it('if every value in their buffers is the same', () => {
    expect(isSameShape(new BoxGeometry(1, 2, 3), new BoxGeometry(1, 2, 3))).toBe(true);
  });

  it('but not if a single one differs', () => {
    const other = new BoxGeometry(1, 2, 3);
    other.attributes['position']!.setX(5, 0.51);
    expect(isSameShape(new BoxGeometry(1, 2, 3), other)).toBe(false);
  });

  it('nor if one has an attribute that the other lacks', () => {
    expect(isSameShape(new BoxGeometry(1, 2, 3), new BoxGeometry(1, 2, 3).deleteAttribute('uv'))).toBe(false);
  });
});

describe('a bed with two rollers alike and two rails alike among its five parts', () => {
  const { parts } = getModel('roller-bed');
  const meshes = (parent: Object3D) => parent.children.filter((child) => child instanceof InstancedMesh);

  it.each([['in its own inks', undefined], ['in one material, as a preview', new MeshBasicMaterial()]])('draws each pair in one call, %s', (_, instead) => {
    const parent = new Object3D();
    const batch = new ModelBatch(parent, 'roller-bed', null, instead);
    // Twice, because a pool that is begun or ended once per part would show on the second frame.
    for (const copies of [1, 3]) {
      batch.begin();
      for (let i = 0; i < copies; i++) batch.add(new Matrix4(), idleInput());
      batch.end();
      expect(meshes(parent).map(({ count }) => count).sort()).toEqual([copies, copies * 2, copies * 2]);
    }
    expect(batch.poses).toHaveLength(parts.length);
    batch.dispose();
    expect(parent.children).toHaveLength(0);
  });

  it('keeps the poses in the order of the parts', () => {
    const batch = new ModelBatch(new Object3D(), 'roller-bed', null);
    batch.begin();
    batch.add(new Matrix4(), idleInput());
    for (const [i, { position }] of parts.entries()) expect(batch.poses[i]!.elements[12]).toBeCloseTo(position?.x ?? 0);
  });
});
