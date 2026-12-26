/**
 * For the model room: the shed as somebody would keep it at home. It ends at its walls, has an outside to them, and stands on
 * a board. The front half of the roof is off, so that one sees inside.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate } from './kit.ts';
import { archway, pathOf, sheet, slab, span, surface } from './parts/ironwork.ts';
import { HALL, band, between, outline, section, windows } from './parts/outside.ts';
import { ARCH_STEPS, DOOR, SHED } from './parts/shed-measures.ts';
import { rose, shed } from './shed.model.ts';
import type { BuildModel } from './types.ts';

const { left, right, cellar, ground } = SHED;
const [near, far] = [HALL.middle + HALL.half, HALL.middle - HALL.half];
const BAYS = (right - left) / SHED.pitch;
/** Thickness of the walls, which stand outside of the hall. */
const WALL = 1.3;
const [west, east] = [left - WALL, right + WALL];
/** Straight pieces in the arch of an end. */
const STEPS = 26;
/** Metres in the shed: how far the board reaches beyond the walls, and its two steps from the top. */
const BEYOND = 2.6;
const BOARDS = [{ out: 0, high: 1.5 }, { out: 1.6, high: 2.2 }] as const;

function board(): BufferGeometry {
  let top = cellar - 0.05;
  return join(...BOARDS.map(({ out, high }) => {
    top -= high;
    const size = (from: number, to: number) => to - from + 2 * (BEYOND + out);
    return ink(block(size(west, east), high, size(far, near), { bevel: 0.35 }).translate((west + east) / 2, top, HALL.middle), 'bottle', { tone: out ? 0 : 0.12 });
  }));
}

/** Seen from the left end, with z to the right. */
const across = (geometry: BufferGeometry, x: number) => geometry.rotateY(-Math.PI / 2).translate(x, 0, 0);
const doorway = (more: number) => archway(DOOR.width + more * 2, DOOR.sill, DOOR.crown + more, ARCH_STEPS).map(([x, y]) => [x + DOOR.z, y] as [number, number]);

function walls(): BufferGeometry {
  const long = east - west, middle = (west + east) / 2;
  return join(
    ...[west, east].flatMap((x) => {
      const inner = x === west ? left : right;
      const holes = x === west ? [pathOf(doorway(0).reverse())] : [];
      const out = Math.sign(x);
      return [
        ink(across(plate(outline(0, STEPS, cellar), WALL - 0.04, { bevel: 0, holes }), (x + inner) / 2), 'dusk', { tone: -0.1 }),
        // The broad pale arch by which one knows the shed from outside, and a plinth below the ground.
        ink(across(plate(between(outline(-0.7, STEPS), outline(1.3, STEPS)), 0.9, { bevel: 0.14 }), x + out * 0.2), 'paper'),
        ink(span([x, cellar, far], [x + out * 0.5, ground, near]), 'navy', { tone: 0.15 }),
      ];
    }),
    ink(across(plate(between(doorway(1.5), doorway(0.02)), 0.9, { bevel: 0.14 }), west - 0.2), 'navy', { tone: 0.3 }),
    ...rose(7.5).map((piece) => piece.translate(-2, 14, 0.02).rotateY(Math.PI / 2).translate(east, 0, 0)),
    ink(sheet([[-long / 2, cellar], [long / 2, cellar], [long / 2, HALL.spring], [-long / 2, HALL.spring]]).rotateY(Math.PI).translate(middle, 0, far), 'dusk'),
    ink(span([west, cellar, far - 0.5], [east, ground, far]), 'navy', { tone: 0.15 }),
    ink(span([west, HALL.spring - 0.7, far - 0.6], [east, HALL.spring, far]), 'dusk', { tone: 0.35 }),
    ...windows(far, Math.PI, true),
    ...Array.from({ length: BAYS }, (_, i) => left + (i + 0.5) * SHED.pitch).flatMap((x) => [
      ink(plate(archway(5.6, 0.7, 12.9, 10), 0.5, { bevel: 0, holes: [pathOf(archway(4.6, 1.2, 12.4, 10).reverse())] }).translate(x, 0, far - 0.2), 'dusk', { tone: 0.3 }),
      ink(slab(0.2, 10.9, 0.16).translate(x, 1.2, far - 0.12), 'navy'),
      ...[4.8, 8.4].map((y) => ink(slab(4.6, 0.2, 0.16).translate(x, y, far - 0.12), 'navy')),
    ]),
    ...Array.from({ length: BAYS - 1 }, (_, i) => ink(slab(1.6, HALL.spring - ground - 0.7, 0.9).translate(left + (i + 1) * SHED.pitch, ground, far - 0.4), 'dusk', { tone: 0.2 })),
  );
}

/** The far half of it, up to the crown. */
function roof(): BufferGeometry {
  const ends = [west, east] as const;
  const [, crown] = section(0.5);
  return join(
    band(0, 0.2, 6, 'navy', 0.1, 0, ends), band(0.2, 0.42, 6, 'pane', 0, 0, ends), band(0.42, 0.5, 3, 'navy', 0.1, 0, ends),
    ...Array.from({ length: BAYS - 1 }, (_, i) => left + (i + 1) * SHED.pitch).map((x) => band(0, 0.5, 14, 'dusk', 0.25, 0.3, [x - 0.55, x + 0.55])),
    ...[0.2, 0.31, 0.42].map((at) => band(at - 0.004, at + 0.004, 1, 'dusk', 0.25, 0.2, ends)),
    // Its underside, dark behind the ribs, and the beam along the edge where the other half would begin.
    ink(surface(1, 14, (u, v) => {
      const [z, y] = section(0.5 * v, -0.5);
      return [left + (right - left) * u, y, z];
    }), 'navy', { tone: -0.35 }),
    ink(span([west, crown - 0.9, HALL.middle - 0.6], [east, crown + 0.5, HALL.middle + 0.3]), 'dusk', { tone: 0.35 }),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    ...shed({ floor: { left, right, back: far, front: near }, end: outline(0, STEPS, cellar) }),
    { name: 'walls', material: 'solid', geometry: walls() },
    { name: 'roof', material: 'solid', geometry: roof() },
    { name: 'board', material: 'solid', geometry: board() },
  ],
});

export default build;
