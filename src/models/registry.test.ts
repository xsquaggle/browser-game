import { Box3, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { boundsOf, restMatrices, trianglesIn } from './bounds.ts';
import { FITTING_SPACE, MACHINE_SPACE, MODEL_LIMITS, RAIL, SCENERY_HEIGHT } from './measures.ts';
import { getModel, modelIds, varietiesOf } from './registry.ts';

/** Room for rounding, in metres. */
const SLACK = 0.02;

describe.each(modelIds())('model %s', (id) => {
  // getModel() itself checks part names, parents and vertex attributes.
  const model = getModel(id);
  const geometries: [string, BufferGeometry][] = model.parts.map((part) => [part.name, part.geometry]);
  if (model.class === 'scenery') geometries.push(['far', model.far]);

  it('has every vertex at a real position', () => {
    for (const [name, geometry] of geometries) {
      const { array } = geometry.getAttribute('position');
      expect(array.length, name).toBeGreaterThan(0);
      expect(Array.from(array).every(Number.isFinite), name).toBe(true);
    }
  });

  it('names its own parts where it says how it is first seen', () => {
    const { follow, beside = [], without = [] } = model.firstLook ?? {};
    const names = model.parts.map(({ name }) => name);
    for (const name of [...(follow ? [follow] : []), ...beside, ...without]) expect(names).toContain(name);
  });

  it('keeps to the limits of its class', () => {
    const limits = MODEL_LIMITS[model.class];
    const triangles = model.parts.reduce((sum, part) => sum + trianglesIn(part.geometry), 0);
    expect(triangles, 'triangles').toBeLessThanOrEqual(limits.triangles);
    // Parts of a fitting that share a shape share a draw call.
    const drawn = model.class === 'fitting' ? [...new Map(model.parts.map((part) => [part.geometry, part])).values()] : model.parts;
    const shadows = drawn.filter((part) => part.castsShadow !== false);
    expect(drawn.length + shadows.length, 'draw calls').toBeLessThanOrEqual(limits.drawCalls);
    if (model.class === 'scenery') {
      expect(trianglesIn(model.far), 'triangles in the far shape').toBeLessThanOrEqual(MODEL_LIMITS.far.triangles);
    }
  });

  if (model.class === 'machine') {
    it('fits its bay at rest', () => {
      const { min, max } = boundsOf(model);
      expect(Math.max(-min.x, max.x), 'reach along the strip').toBeLessThanOrEqual(MACHINE_SPACE.x + SLACK);
      expect(Math.max(-min.z, max.z), 'reach across the strip').toBeLessThanOrEqual(MACHINE_SPACE.z + SLACK);
      expect(max.y, 'height').toBeLessThanOrEqual(MACHINE_SPACE.top + SLACK);
      expect(min.y, 'lowest point').toBeGreaterThanOrEqual(MACHINE_SPACE.bottom - SLACK);
    });
  }

  if (model.class === 'fitting') {
    it('stays out of the way of the bays beside it', () => {
      const { min, max } = boundsOf(model);
      expect(max.x, 'reach along the travel').toBeLessThanOrEqual(FITTING_SPACE.x);
      expect(Math.max(-min.z, max.z), 'reach to the audience').toBeLessThanOrEqual(FITTING_SPACE.z);
      expect(max.y, 'height').toBeLessThanOrEqual(FITTING_SPACE.top);
      const rest = restMatrices(model.parts);
      const corner = new Vector3();
      for (const [i, { name, geometry }] of model.parts.entries()) {
        const corners = geometry.getAttribute('position');
        const [between, outside] = [new Box3(), new Box3()];
        for (let at = 0; at < corners.count; at++) {
          corner.fromBufferAttribute(corners, at).applyMatrix4(rest[i]!);
          (Math.abs(corner.z) < RAIL.z ? between : outside).expandByPoint(corner);
        }
        for (const [box, ahead, bottom] of [[between, FITTING_SPACE.between.ahead, FITTING_SPACE.between.bottom], [outside, FITTING_SPACE.x, FITTING_SPACE.bottom]] as const) {
          expect(box.min.x, `${name}, reach against the travel`).toBeGreaterThanOrEqual(-ahead);
          expect(box.min.y, `${name}, lowest point`).toBeGreaterThanOrEqual(bottom);
        }
      }
    });
  }

  if (model.class === 'scenery') {
    it('stands on the land, and its far shape has the same size', () => {
      const near = boundsOf(model);
      const far = new Box3().setFromBufferAttribute(model.far.getAttribute('position') as never);
      expect(near.min.y, 'lowest point').toBeLessThanOrEqual(SLACK);
      expect(near.max.y, 'height').toBeLessThanOrEqual(SCENERY_HEIGHT + SLACK);
      const size = near.max.distanceTo(near.min);
      expect(far.max.distanceTo(near.max), 'far shape, upper corner').toBeLessThan(size * 0.15);
      expect(far.min.distanceTo(near.min), 'far shape, lower corner').toBeLessThan(size * 0.15);
    });
  }
});

it('finds the varieties of a model by file name', () => {
  expect(varietiesOf('test-tree')).toEqual(['test-tree', 'test-tree-2']);
  expect(varietiesOf('test')).toEqual([]);
});
