import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boundsOf } from './bounds.ts';
import { BAY } from './measures.ts';
import { CART, HOIST_ARM, HOIST_RAIL, PULLEY, UP } from './parts/hoist-measures.ts';
import { MOUNTAINS_Z, NET } from './parts/shed-measures.ts';
import { POST_Z } from './parts/runs.ts';
import { getModel, modelIds } from './registry.ts';

function boundsOfPart(name: string): Box3 {
  const { geometry } = getModel('hoist').parts.find((part) => part.name === name)!;
  return new Box3().setFromBufferAttribute(geometry.getAttribute('position') as never);
}

describe('the hoist', () => {
  const cart = boundsOfPart('cart');
  const arm = boundsOfPart('arm');

  it('has a cart as large as its measures say, with its wheels on the rail', () => {
    expect(cart.max.x).toBeCloseTo(CART.long, 1);
    expect(cart.min.y).toBeCloseTo(0, 1);
    expect(cart.max.y).toBeCloseTo(CART.ring + 0.1, 1);
    const rest = getModel('hoist').parts.find(({ name }) => name === 'cart')!.position as Vector3;
    expect(rest.y).toBeCloseTo(-UP - CART.ring, 9);
  });

  it('runs clear of the machines, the posts and the mountains', () => {
    const [front, back] = [HOIST_RAIL.z + cart.max.z, HOIST_RAIL.z + cart.min.z];
    for (const id of modelIds()) if (getModel(id).class === 'machine') expect(boundsOf(getModel(id)).min.z, id).toBeGreaterThan(front);
    expect(POST_Z - 0.18).toBeGreaterThan(front);
    // Nothing of the mountains' works stands further forward than this, but for the caps on their axles.
    expect(MOUNTAINS_Z + 2.78).toBeLessThan(back + 0.02);
  });

  it('passes the arms of the runs below on its way up', () => {
    const order = ['return', 'floor', 'ceiling', 'stage'];
    for (const [i, run] of order.entries()) {
      const { lane } = HOIST_ARM[run]!;
      expect(lane + arm.min.x, run).toBeGreaterThan(-BAY / 2 - 0.05);
      expect(lane + cart.max.x, run).toBeLessThan(BAY / 2);
      for (const below of order.slice(0, i)) {
        const { lane: its } = HOIST_ARM[below]!;
        const clear = lane + cart.min.x > its + arm.max.x || lane + cart.max.x < its + arm.min.x;
        expect(clear, `${run} past ${below}`).toBe(true);
      }
    }
  });

  it('has its rope on the right side of the pulley', () => {
    expect(arm.max.x).toBeLessThan(0.1);
    expect(arm.min.x).toBeLessThan(-2 * PULLEY);
  });

  it('rolls over the posts of the nets', () => {
    const rail = boundsOf(getModel('net'));
    expect(HOIST_RAIL.top).toBeGreaterThan(NET.sag);
    expect(rail.max.y).toBeCloseTo(HOIST_RAIL.top, 2);
  });
});
