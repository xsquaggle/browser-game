import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boundsOf, trianglesIn } from './bounds.ts';
import { BAY, CELL, LAND_TOP, MODEL_LIMITS, STRIP_WIDTH } from './measures.ts';
import { PLATFORM } from './parts/station.ts';
import { getModel } from './registry.ts';

const PARTS = [1, 2, 3, 4, 5, 6].map((n) => `station-${n}`);
/** All six share this many triangles, because they stand in the window while nothing else happens. */
const TRIANGLES = 15_000;
/** The roof, the awning and the clock rest on the parts below them. */
const STAND_ON_THE_LAND = ['station-1', 'station-2', 'station-3', 'station-5'];

describe.each(PARTS)('%s', (id) => {
  const model = getModel(id);
  if (model.class !== 'fixture' || !model.far) throw new Error(`${id} needs a far shape`);
  const { far } = model;
  const { min, max } = boundsOf(model);

  it('keeps to its section and passes under the machines', () => {
    expect(model.parts).toHaveLength(1);
    expect(max.y).toBeLessThanOrEqual(LAND_TOP);
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(STRIP_WIDTH / 2);
    // Any longer, and its ends lift off the smallest wheel.
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(1.56);
    if (id === 'station-1') expect(max.x - min.x).toBeCloseTo(CELL + 0.02);
  });

  it('is rooted in the land', () => {
    if (STAND_ON_THE_LAND.includes(id)) expect(min.y).toBeLessThanOrEqual(id === 'station-1' ? -0.1 : PLATFORM.foot + 0.01);
  });

  it('has a cheap far shape of the same size', () => {
    expect(trianglesIn(far)).toBeLessThanOrEqual(MODEL_LIMITS.far.triangles);
    const size = max.distanceTo(min);
    const box = new Box3().setFromBufferAttribute(far.getAttribute('position') as never);
    expect(box.max.distanceTo(max)).toBeLessThan(size * 0.15);
    expect(box.min.distanceTo(min)).toBeLessThan(size * 0.15);
  });
});

it('is not too rich', () => {
  const each = PARTS.map((id, i) => trianglesIn(getModel(id).parts[0]!.geometry) * (i === 0 ? BAY / CELL : 1));
  expect(each.reduce((sum, count) => sum + count)).toBeLessThanOrEqual(TRIANGLES);
});
