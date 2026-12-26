/**
 * What hides the Undercroft until it opens: the yard over the stage's left half, and the arcaded
 * wall that holds it up. It all goes down as one piece, like the stage of a theatre, and leaves
 * the machinery below standing in the open.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate, rod, turned } from './kit.ts';
import { arc, pathOf, shuffled, sheet, slab, span } from './parts/ironwork.ts';
import { OPENING, SHED, WALL } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const { ground, cellar } = SHED;
const { left, right, face } = WALL;
const BAYS = 5;
const PITCH = (right - left) / BAYS;
const HALF = PITCH / 2 - 1.05;
const SPRING = -13.6;
/** Just lighter than the stone behind it, and flat. The machines are what one should look at. */
const STONE = -0.55;

type Points = [number, number][];
const opening = (grow: number): Points => [[HALF + grow, cellar], ...arc(0, SPRING, HALF + grow, 0, 180, 16), [-HALF - grow, cellar]];

function arcade(): BufferGeometry[] {
  const middles = Array.from({ length: BAYS }, (_, i) => left + (i + 0.5) * PITCH);
  const pieces: BufferGeometry[] = [];
  for (const x of middles) {
    pieces.push(
      ink(sheet([[-PITCH / 2, cellar], [PITCH / 2, cellar], [PITCH / 2, ground - 1.2], [-PITCH / 2, ground - 1.2]], [pathOf(opening(0).reverse())]).translate(x, 0, face), 'dusk', { tone: STONE }),
      // The bays are closed, a metre back. A lower arch in each of them, bricked up long ago.
      ink(sheet(opening(0)).translate(x, 0, face - 1), 'navy', { tone: -0.5 }),
      ink(plate(opening(0.34), 0.24, { bevel: 0, holes: [pathOf(opening(0.01).reverse())] }).translate(x, 0, face + 0.1), 'dusk', { tone: 0.1 }),
      ...opening(0).slice(1).map(([x1, y1], i) => {
        const [x0, y0] = opening(0)[i]!;
        const length = Math.hypot(x1 - x0, y1 - y0);
        return ink(sheet([[0, 0], [length, 0], [length, 1], [0, 1]]).rotateX(-Math.PI / 2).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate(x + x0, y0, face), 'navy', { tone: 0.06 });
      }),
      ink(block(0.9, 1.3, 0.5, { bevel: 0.08, taper: 1.3 }).translate(x, SPRING + HALF - 0.1, face + 0.12), 'dusk', { tone: 0.12 }),
    );
  }
  for (let i = 0; i <= BAYS; i++) {
    const x = left + i * PITCH;
    pieces.push(
      ink(slab(1.05, ground - 1.2 - cellar, 0.5).translate(x, cellar, face + 0.15), 'dusk', { tone: STONE }),
      ink(block(1.5, 1.5, 0.9, { bevel: 0.1 }).translate(x, cellar, face + 0.2), 'dusk', { tone: 0.08 }),
      ink(block(1.35, 0.5, 0.8, { bevel: 0.08 }).translate(x, SPRING - 0.3, face + 0.2), 'dusk', { tone: 0.08 }),
    );
  }
  return pieces;
}

function cornice(): BufferGeometry[] {
  const length = right - left;
  const middle = (left + right) / 2;
  const at = (g: BufferGeometry, y: number, z: number) => g.translate(middle, y, z);
  return [
    ink(at(block(length, 0.75, 1, { bevel: 0.1 }), ground - 1.25, face - 0.2), 'dusk', { tone: 0.08 }),
    ink(at(block(length + 0.3, 0.5, 1.5, { bevel: 0.12 }), ground - 0.5, face - 0.1), 'dusk', { tone: 0.16 }),
    // The yard behind it, which is the floor under the stage.
    ink(span([left, ground - 0.6, OPENING.back], [right, ground, face - 0.6]), 'dusk', { tone: -0.3 }),
    // Slots in the yard for the wheel at the strip's left end.
    ...[-1, 1].map((side) => ink(sheet([[-2.95, -0.42], [2.95, -0.42], [2.95, 0.42], [-2.95, 0.42]]).rotateX(-Math.PI / 2).translate(0, ground + 0.02, side * 3.45), 'navy', { tone: -0.55 })),
    // The side of the yard, seen past the Great Wheel.
    ink(sheet([[-face, cellar], [-OPENING.back, cellar], [-OPENING.back, ground - 0.6], [-face, ground - 0.6]]).rotateY(Math.PI / 2).translate(right, 0, 0), 'navy', { tone: 0.3 }),
  ];
}

/** Bricks that show through the plaster, a drain, a lamp bracket without a lamp. */
function traces(): BufferGeometry[] {
  const random = shuffled(31);
  const pieces: BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    const x = left + PITCH * Math.floor(random() * BAYS + 0.5) + (random() - 0.5) * 1.2;
    const y = cellar + 2 + Math.floor(random() * 26) * 0.62;
    const lean = i % 2 ? 1 : -1;
    for (let k = 0; k < 3; k++) pieces.push(ink(slab(0.85, 0.36, 0.1).translate(Math.max(left + 0.6, Math.min(right - 0.6, x + (k % 2) * 0.55 * lean)), y + k * 0.52, face + (Math.abs((x - left) % PITCH) < 0.6 ? 0.42 : 0.42)), 'dusk', { tone: 0.1 }));
  }
  const drain = left + PITCH * 2 + 1.05;
  pieces.push(
    ink(rod([[drain, cellar + 0.4, face + 0.35], [drain, ground - 2, face + 0.35], [drain, ground - 1.3, face + 0.7]], 0.17, { sides: 4 }), 'navy', { tone: -0.3 }),
    ink(turned([[0.2, 0], [0.42, 0.55], [0.42, 0.7], [0, 0.7]], 8).translate(drain, ground - 1.75, face + 0.45), 'navy', { tone: -0.3 }),
  );
  return pieces;
}

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { follow: 'wall' },
  parts: [{ name: 'wall', material: 'hall', castsShadow: false, geometry: join(...arcade(), ...cornice(), ...traces()) }],
});

export default build;
