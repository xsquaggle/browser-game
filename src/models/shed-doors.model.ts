/**
 * The great doors at the left end of the hall. They stay shut until the ending, with a line of
 * daylight between them from the first minute on. Then both leaves swing outwards.
 */
import type { BufferGeometry } from 'three';
import { Vector3 } from 'three';
import { block, ink, join, plate, rod, turned } from './kit.ts';
import { archway, mirrored, sheet, slab } from './parts/ironwork.ts';
import { ARCH_STEPS, DOOR, SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const HALF = DOOR.width / 2;
const HEIGHT = DOOR.crown - DOOR.sill;
/** Daylight comes through between the leaves and under them. */
const GAP = 0.12;
const THICK = 0.4;

/** One leaf from its hinge at x = 0 to the middle, seen from inside, standing on y = 0. */
function leaf(): BufferGeometry {
  const right = archway(DOOR.width, 0, HEIGHT, ARCH_STEPS).filter(([x]) => x >= 0);
  const outline = [[GAP, GAP], [HALF, GAP], ...right.slice(1), [GAP, HEIGHT]].map(([x, y]) => [HALF - x!, y!] as [number, number]).reverse();
  const pieces = [ink(plate(outline, THICK, { bevel: 0.05 }), 'navy', { tone: -0.1 })];
  const top = (x: number) => HEIGHT - HALF + Math.sqrt(Math.max(0, HALF ** 2 - (HALF - x) ** 2));
  // Upright boards, iron straps across them, and a brace that keeps the leaf from sagging.
  for (let x = 1.05; x < HALF - 0.4; x += 1.05) pieces.push(ink(slab(0.07, top(x) - 0.5, 0.05).translate(x, 0.3, THICK / 2), 'navy', { tone: -0.5 }));
  const strap = (y: number) => {
    const from = y < HEIGHT - HALF ? 0.15 : HALF - Math.sqrt(HALF ** 2 - (y - HEIGHT + HALF) ** 2) + 0.35;
    return ink(block(HALF - from - 0.35, 0.42, 0.16, { bevel: 0.04 }).translate((from + HALF - 0.35) / 2, y - 0.21, THICK / 2 + 0.06), 'dusk', { tone: 0.12 });
  };
  const middle = HEIGHT / 2 - 0.4;
  const brace = (from: number, to: number) => ink(rod([[0.6, from, THICK / 2 + 0.08], [HALF - 0.7, to, THICK / 2 + 0.08]], 0.15, { sides: 4 }), 'dusk', { tone: 0.12 });
  pieces.push(strap(0.9), strap(middle), strap(HEIGHT - HALF * 0.55), brace(1.2, middle - 0.3), brace(middle + 0.3, HEIGHT - HALF * 0.55 - 0.3));
  pieces.push(ink(turned([[0.16, 0], [0.16, 0.12], [0.07, 0.2], [0.07, 0.5], [0.2, 0.55], [0.2, 0.66], [0, 0.7]], 12).rotateX(Math.PI / 2).translate(HALF - 0.8, 2, THICK / 2), 'brass'));
  return join(...pieces);
}

/** Where the hinges are, and both leaves, built facing +z and turned to face along the hall. */
export const DOOR_X = SHED.left - 0.25;
export const leaves = (): { near: BufferGeometry; far: BufferGeometry } => ({ near: leaf().rotateY(Math.PI / 2), far: mirrored(leaf()).rotateY(Math.PI / 2) });

const build: BuildModel = () => {
  const { near, far } = leaves();
  const x = DOOR_X;
  return {
    class: 'fixture',
    firstLook: { turn: -70, byDay: true },
    parts: [
      { name: 'near-leaf', material: 'hall', castsShadow: false, position: new Vector3(x, DOOR.sill, DOOR.z + HALF), geometry: near },
      { name: 'far-leaf', material: 'hall', castsShadow: false, position: new Vector3(x, DOOR.sill, DOOR.z - HALF), geometry: far },
      {
        name: 'daylight',
        material: 'solid',
        castsShadow: false,
        position: new Vector3(x - 0.4, DOOR.sill, DOOR.z),
        geometry: ink(sheet(archway(DOOR.width - 0.2, -0.02, HEIGHT - 0.1, ARCH_STEPS)).rotateY(Math.PI / 2), 'signal'),
      },
    ],
  };
};

export default build;
