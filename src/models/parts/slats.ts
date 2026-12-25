/** The boards that carry the strips, one to a cell. */
import { PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { block, crease, ink, join } from '../kit.ts';
import { CELL } from '../measures.ts';

/** How long and high a board is, how far its lower side lies under the land, and how much it stands out on either side. */
export const SLAT = { long: CELL - 0.07, high: 0.14, below: 0.34, over: 0.15, bevel: 0.03 };

/**
 * One board under a strip. Only its two ends are solid, in the ink of `liveryA`. Between them there is
 * just the side that is seen from inside the loop: whoever looks along a board that is solid from end
 * to end sees specks of it through the land, because the depth of such a face is a guess.
 */
export function slat(width: number): BufferGeometry {
  const { long, high, below, over, bevel } = SLAT;
  const wide = width + over * 2;
  const solid = 0.4;
  const end = openAt(block(long, high, solid, { bevel }).translate(0, -below, (wide - solid) / 2), wide / 2 - solid + bevel);
  // Lower than the ends, so that the cellars of the houses stay above it, also where a house tilts on its way round a wheel.
  const inside = (along: number, y: number) => crease(new PlaneGeometry(along, wide).rotateX(Math.PI / 2)).translate(0, y, 0);
  return join(
    ...[end, end.clone().rotateY(Math.PI)].map((piece) => ink(piece, 'liveryA')),
    ink(inside(long, -0.43), 'timber'),
    // The dark between two boards. Longer than a cell, because the boards spread where the strip bends to the other side.
    ink(inside(CELL * 1.25, -0.41), 'plum', { tone: -1 }),
  );
}

/** Takes away the faces that lie within `z`, where nobody can look. */
function openAt(geometry: BufferGeometry, z: number): BufferGeometry {
  const corners = geometry.getAttribute('position');
  const kept = Array.from({ length: corners.count / 3 }, (_, i) => [3 * i, 3 * i + 1, 3 * i + 2])
    .filter((face) => face.some((corner) => corners.getZ(corner) > z + 1e-4));
  return geometry.setIndex(kept.flat()).toNonIndexed();
}
