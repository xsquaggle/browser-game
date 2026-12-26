import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CART } from '../models/parts/hoist-measures.ts';
import { getModel } from '../models/registry.ts';
import { seatFor, seatsFor } from './hoist-seats.ts';
import { modelsOf } from './varieties.ts';

const KINDS = ['tree', 'sheep', 'house'] as const;
/** The largest that a thing on open land grows. */
const LARGEST = 1.1;
const seats = KINDS.flatMap((kind) => modelsOf(kind).flatMap((id) => Array.from({ length: seatsFor(kind) }, (_, seat) => ({ kind, id, seat }))));

describe('a seat in the cart', () => {
  it.each(seats)('$seat holds $id clear of the tub and the rope', ({ kind, id, seat }) => {
    const { geometry } = getModel(id).parts[0]!;
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
    seatFor(kind, seat, LARGEST, mesh.matrixWorld);

    const at = new Vector3(), position = geometry.getAttribute('position');
    let out = 0, lowest = Infinity;
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      lowest = Math.min(lowest, at.y);
      // The tub is an oval, which is a little wider at the rim.
      const long = CART.long - 0.12 + (0.08 * (at.y - CART.floor)) / (CART.rim - CART.floor);
      const wide = long - (CART.long - CART.wide);
      if (at.y < CART.rim - 0.02) out = Math.max(out, (Math.hypot(at.x / long, at.z / wide) - 1) * wide);
    }
    expect(out, 'through the side').toBeLessThan(0.02);
    expect(lowest, 'through the floor').toBeGreaterThan(CART.floor + 0.05);

    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 9 - CART.ring + 0.1);
    for (const [x, z] of [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]] as const) {
      ray.ray.origin.set(x, 9, z);
      expect(ray.intersectObject(mesh), 'through the rope').toHaveLength(0);
    }
  });
});
