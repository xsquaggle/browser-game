import { Triangle, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { printOn } from './parcel.ts';
import type { Mark } from './parcel.ts';

/** A sheet from (-1, 0) to (1, 1) with a fold at x = 0, and its back. */
const height = (x: number) => 0.5 - Math.abs(x) * 0.5;
const FOLDED = [[-1, 0], [0, 1]].flatMap(([from, to]) => {
  const at = (x: number, y: number) => new Vector3(x, y, height(x));
  const [a, b, c, d] = [at(from!, 0), at(to!, 0), at(to!, 1), at(from!, 1)];
  return [a, b, c, a, c, d, ...[a, c, b, a, d, c].map((p) => p.clone().setZ(-p.z))];
});

const PATCH: Mark = { ink: 'paper', tone: 0, patches: [[[-0.5, 0.25], [0.5, 0.25], [0.5, 0.75], [-0.5, 0.75]]] };

function printed(mark: Mark): Triangle[] {
  const position = printOn(FOLDED, [mark])[0]!.getAttribute('position');
  const corner = (i: number) => new Vector3().fromBufferAttribute(position, i);
  return Array.from({ length: position.count / 3 }, (_, i) => new Triangle(corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)));
}

describe('marks on folded paper', () => {
  it('bend with the folds and lose nothing there', () => {
    const faces = printed(PATCH);
    const area = faces.reduce((sum, face) => sum + face.getArea(), 0);
    // One metre by half a metre, seen from the front. The paper leans, so there is more of it.
    expect(area).toBeCloseTo(0.5 * Math.hypot(1, 0.5), 5);
    for (const { a, b, c } of faces) for (const { x, z } of [a, b, c]) expect(z - height(x)).toBeGreaterThan(0.01);
  });

  it('are on the front only, unless they go around', () => {
    const facing = (mark: Mark) => new Set(printed(mark).map((face) => Math.sign(face.getNormal(new Vector3()).z)));
    expect([...facing(PATCH)]).toEqual([1]);
    expect([...facing({ ...PATCH, around: true })].sort()).toEqual([-1, 1]);
  });
});
