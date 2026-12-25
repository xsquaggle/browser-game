import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import sling, { CROWNS, LOOSE, TOP, strapsFor } from '../techart/animations/sling.animation.ts';
import { restMatrices } from './bounds.ts';
import { RAIL } from './measures.ts';
import { STRAPS } from './parts/crane-measures.ts';
import { getModel, modelIds } from './registry.ts';

const down = new Vector3(0, -1, 0);
const material = new MeshBasicMaterial({ side: DoubleSide });

/** How high the machine reaches under one strap, or null if nothing of it is there. */
function crown(id: string, x: number, z: number): number | null {
  const { parts } = getModel(id);
  const rest = restMatrices(parts);
  const meshes = parts.map(({ geometry }, i) => {
    const mesh = new Mesh(geometry, material);
    mesh.matrixWorld.copy(rest[i]!);
    return mesh;
  });
  return new Raycaster(new Vector3(x, STRAPS.top, z), down).intersectObjects(meshes)[0]?.point.y ?? null;
}

const machines = modelIds().filter((id) => getModel(id).class === 'machine' && !id.startsWith('test-'));

it('repeats the sizes of the sling', () => {
  expect([TOP, LOOSE]).toEqual([STRAPS.top, STRAPS.loose]);
});

it.each(machines)('ends its straps on the frame of the %s', (id) => {
  // The shaker has no frame behind the strip. It hangs under the land, and no crane puts it there.
  const sides = id === 'shaker' ? [RAIL.z] : [RAIL.z, -RAIL.z];
  for (const z of sides) for (const x of [-STRAPS.apart, STRAPS.apart]) {
    const height = crown(id, x, z);
    expect(height, `at ${x}, ${z}`).not.toBeNull();
    expect(Math.abs(CROWNS[id]! - height!), `${height} at ${x}, ${z}`).toBeLessThan(0.06);
  }
});

it('puts the shackles where the straps end', () => {
  const pose = () => ({ position: new Vector3(), rotation: { set() {} }, scale: new Vector3(1, 1, 1) }) as never as Parameters<NonNullable<(typeof sling)[string]>>[0];
  for (const kind of [null, ...Object.keys(CROWNS)]) {
    const [straps, shackles] = [pose(), pose()];
    const input = { amount: strapsFor(kind) } as Parameters<NonNullable<(typeof sling)[string]>>[1];
    sling['straps']!(straps, input);
    sling['shackles']!(shackles, input);
    const height = (kind && CROWNS[kind]) || LOOSE;
    expect(LOOSE + shackles.position.y).toBeCloseTo(height, 9);
    expect(TOP - (TOP - LOOSE) * straps.scale.y).toBeCloseTo(height, 9);
  }
});
