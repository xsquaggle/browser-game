import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLYWHEEL, LINE } from './parts/drive-measures.ts';
import { LEVEL, NIGHT_RAIL, RUN } from './parts/shed-measures.ts';
import { WHEEL_RADIUS } from './measures.ts';
import { getModel } from './registry.ts';

/** Every corner of the frame in its place under the works, with heights measured from the strip. */
const corners = (() => {
  const position = getModel('return-frame').parts[0]!.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).setY(position.getY(i) - LEVEL.back));
})();
const { z, gauge, over, from, to } = NIGHT_RAIL;

describe('what carries the runs', () => {
  it.each(['stage-frame', 'undercroft-frame', 'return-frame'])('lays no beam of %s through a wheel', (id) => {
    const position = getModel(id).parts[0]!.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getZ(i)) > 3.3) continue;
      expect(position.getX(i)).toBeGreaterThan(WHEEL_RADIUS.small);
      expect(position.getX(i)).toBeLessThan(RUN - WHEEL_RADIUS.inner);
    }
  });
});

describe('the rail of the night carriage', () => {
  it('has its running side where the wheels are, in every place that the carriage can take', () => {
    // Bays 1 to 8, the axles of its trucks, and half a wheel.
    expect(4 * 1 + 1.5 - 3.1 - 0.78 - 0.46).toBeGreaterThan(from + 0.08);
    expect(4 * 8 + 1.5 + 3.1 + 0.78 + 0.46).toBeLessThan(to - 0.08);
    const frame = new Mesh(getModel('return-frame').parts[0]!.geometry);
    for (const side of [-1, 1]) {
      for (let x = from + 0.5; x <= to - 0.5; x += 2) {
        const [first] = new Raycaster(new Vector3(x, LEVEL.back, z + side * gauge), new Vector3(0, 1, 0)).intersectObject(frame);
        expect(first?.distance).toBeCloseTo(over, 6);
      }
    }
  });

  it('leaves the room under it free, but for a stop at each end', () => {
    const inside = corners.filter((at) => at.z > 4.9 && at.y < over - 1e-6);
    expect(inside.length).toBeGreaterThan(0);
    for (const at of inside) {
      expect(Math.min(at.x - from, to - at.x)).toBeLessThan(0.1);
      expect(at.y).toBeGreaterThan(over - 0.5);
    }
  });

  it('clears the flywheel at the left end, and the line shaft all along', () => {
    const shaft = -LINE.y;
    for (const at of corners) {
      if (at.x < 0.3 && at.z > LINE.z) expect(at.y).toBeGreaterThan(shaft + FLYWHEEL.radius);
      if (Math.abs(at.z - LINE.z) < 0.25) expect(Math.abs(at.y - shaft)).toBeGreaterThan(0.25);
    }
  });
});
