/** What all trees are made of. */
import { BufferGeometry, SphereGeometry, Vector3 } from 'three';
import { crease, ink, turned } from '../kit.ts';

/** Moves every vertex, then works the light out again. */
export function reshape(geometry: BufferGeometry, move: (at: Vector3) => void, angle?: number): BufferGeometry {
  const position = geometry.getAttribute('position');
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    move(at);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  return crease(geometry, angle);
}

/** Leans over more and more towards the top, by this many metres at a height of one. */
export const bend = (x: number, z: number) => (at: Vector3): void => {
  const lean = Math.max(0, at.y) ** 2;
  at.x += x * lean;
  at.z += z * lean;
};

/** Thin and dark. It goes a little way into the ground, because a tree on a slope would show a gap. */
export function trunk(height: number, thick: number, sides: number): BufferGeometry {
  return ink(turned([[thick * 1.7, -0.16], [thick * 1.05, 0.08], [thick * 0.8, height]], sides), 'plum');
}

/** A round mass of leaves. */
export function ball(x: number, y: number, z: number, radius: number, across: number, down: number, flat = 0.9): BufferGeometry {
  return crease(new SphereGeometry(radius, across, down).scale(1, flat, 1), Math.PI).translate(x, y, z);
}
