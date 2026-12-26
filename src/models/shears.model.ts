/**
 * The shears, in a glass case that has hung there since the first minute, "in case of arrival". At
 * the end its front swings open, and the shears run along a rail to where the strip comes onto the
 * stage, turn on their chain, and cut it through.
 *
 * The origin is the house.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { archway, pathOf, sheet, slab, span } from './parts/ironwork.ts';
import { lettering } from './parts/lettering.ts';
import { SHEARS, SHEARS_SIGN } from './parts/shears-measures.ts';
import type { BuildModel } from './types.ts';

const { case: box, pivot, z, rail, blade } = SHEARS;
const DEPTH = 1.1;
/** The board stands behind the shears, and the front of the case before them. */
const BOARD = z - DEPTH / 2;
/** From the middle of the case to its hinge. */
const HINGE = box.half + 0.3;

/** The back of the case, on two straps that slide past the rail. */
function board(): BufferGeometry {
  const { foot, crown, half } = box;
  const outline = archway(half * 2 + 0.7, foot - 0.35, crown + 0.35, 30);
  return join(
    ink(plate(outline, 0.3, { bevel: 0.08 }).translate(0, 0, BOARD - 0.16), 'bottle', { tone: -0.35 }),
    ...[-2.2, 2.2].map((x) => ink(slab(0.12, rail - crown + 2.6, 0.12).translate(x, crown - 2.4, BOARD - 0.05), 'bottle', { tone: -0.2 })),
    // Hooks on which the shears rest.
    ...[-1, 1].map((side) => ink(rod([[side * 1.02, pivot + 2.68, BOARD], [side * 1.02, pivot + 2.68, z + 0.3], [side * 1.02, pivot + 2.92, z + 0.36]], 0.09, { sides: 6 }), 'brass', { tone: 0.12 })),
  );
}

/** The rail, from over the case to over the first wheel, and what it hangs from. */
function track(): BufferGeometry {
  const { x } = box;
  return join(
    ink(span([x - 2.6, rail, z - 0.1], [SHEARS.cut + 1.4, rail + 0.42, z + 0.1]), 'bottle', { tone: 0 }),
    ink(span([x - 2.6, rail - 0.08, z - 0.24], [SHEARS.cut + 1.4, rail + 0.02, z + 0.24]), 'bottle', { tone: 0.2 }),
    ...[x - 2.4, -4.2, SHEARS.cut + 1.1].map((at) => ink(slab(0.09, 20, 0.09).translate(at, rail + 0.4, z), 'navy', { tone: 0.3 })),
  );
}

/** Frame and pane in one, with the hinge on its left. The pane is only seen by its lettering and two streaks of light. */
function cover(): BufferGeometry {
  const { foot, crown, half } = box;
  const [low, high] = [-0.35, crown - foot + 0.3];
  const outer = archway(half * 2 + 0.6, low, high, 30);
  const inner = archway(half * 2 - 0.1, 0, crown - foot - 0.05, 30);
  const sign = block(half * 2 + 0.52, 1.78, 0.14, { bevel: 0.03 }).translate(0, 0.02, DEPTH / 2 + 0.07);
  const streak = (x: number, y: number, wide: number, tall: number) => ink(sheet([[x, y], [x + wide, y], [x + wide + tall * 0.42, y + tall], [x + tall * 0.42, y + tall]]).translate(0, 0, 0.02), 'lilac', { tone: 0.1 });
  return join(
    ink(plate(outer, DEPTH * 1.5, { bevel: 0.1, holes: [pathOf([...inner].reverse())] }).translate(0, 0, -DEPTH), 'bottle', { tone: 0.12 }),
    ink(block(half * 2 + 1.1, 0.34, 0.4, { bevel: 0.08 }).translate(0, low - 0.12, 0), 'bottle', { tone: 0.12 }),
    ink(sign, 'paper', { tone: 0.12 }),
    lettering(SHEARS_SIGN[0], 0.59, 'bottle').translate(0, 0.99, DEPTH / 2 + 0.145),
    lettering(SHEARS_SIGN[1], 0.59, 'bottle').translate(0, 0.21, DEPTH / 2 + 0.145),
    streak(-2.0, 2.4, 0.3, 2.3),
    streak(-1.53, 2.4, 0.11, 2.3),
    // A boss at the crown.
    ink(block(0.5, 0.34, 0.24, { bevel: 0.05 }).translate(0, high - 0.42, 0.04), 'brass', { tone: 0.12 }),
  ).translate(HINGE, 0, DEPTH);
}

/** What runs along the rail. */
function runner(): BufferGeometry {
  return join(
    ink(block(1.1, 0.34, 0.7, { bevel: 0.06 }).translate(0, -0.48, 0), 'vermilion', { tone: 0.12 }),
    ...[-0.36, 0.36].map((x) => ink(turned([[0.2, -0.32], [0.2, 0.32], [0, 0.36]], 14).rotateX(Math.PI / 2).translate(x, 0.12, 0), 'brass', { tone: 0.12 })),
    ink(plate([[-0.5, -0.4], [0.5, -0.4], [0.5, 0.3], [-0.5, 0.3]], 0.08, { bevel: 0.02 }).translate(0, 0, 0.3), 'vermilion', { tone: 0.12 }),
  );
}

/** The pin through both halves, and the swivel above it on which they hang. */
function pin(): BufferGeometry {
  return join(
    ink(turned([[0.36, -0.36], [0.4, -0.3], [0.4, 0.3], [0.36, 0.36], [0.2, 0.36], [0.16, 0.42], [0, 0.42]], 22).rotateX(Math.PI / 2), 'brass', { tone: 0.14 }),
    ink(plate(curve([[-0.18, 0.2], [-0.16, 1.3], [-0.2, 2.7], [0.2, 2.7], [0.16, 1.3], [0.18, 0.2]], 3).reverse(), 0.12, { bevel: 0.03 }).translate(0, 0, -0.36), 'brass', { tone: -0.1 }),
    ink(turned([[0.12, 2.55], [0.3, 2.65], [0.3, 2.9], [0.12, 3.05], [0, 3.05]], 14).translate(0, 0, -0.36), 'brass', { tone: 0.12 }),
  );
}

/** One half: a blade on the left, that crosses the pin into a handle on the right. */
function half(): BufferGeometry {
  const thick = 0.22;
  const ringOf = (rx: number, ry: number, lean: number) => Array.from({ length: 28 }, (_, i): [number, number] => {
    const a = (i / 28) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * rx, Math.sin(a) * ry];
    return [1.04 + x * Math.cos(lean) + y * Math.sin(lean), 1.96 - x * Math.sin(lean) + y * Math.cos(lean)];
  });
  const shank = curve([[-0.42, -0.5], [-0.3, 0.2], [0.18, 0.95], [0.42, 1.45]], 5);
  const back = curve([[1.0, 1.15], [0.62, 0.72], [0.4, 0.2], [0.3, -0.42]], 5);
  return join(
    // The blade is hollow ground: a pale bevel along the edge, which is the sharp part.
    ink(plate([[0.05, -blade], [0.12, -0.35], [-0.2, -0.35], [-0.16, -blade + 0.9]], thick, { bevel: 0.02 }), 'paper', { tone: 0.12 }),
    ink(plate([[-0.02, -blade + 0.02], [-0.18, -0.35], [-0.62, -0.35], ...curve([[-0.66, -1.2], [-0.52, -2.8], [-0.1, -blade + 0.02]], 6)].reverse() as [number, number][], thick - 0.03, { bevel: 0.02 }), 'brass', { tone: 0.32 }),
    ink(plate([...back, ...shank] as [number, number][], thick + 0.06, { bevel: 0.06 }), 'vermilion', { tone: 0.12 }),
    ink(plate(ringOf(0.74, 1.0, 0.16), thick + 0.16, { bevel: 0.1, holes: [pathOf(ringOf(0.42, 0.68, 0.16).reverse())] }), 'vermilion', { tone: 0.12 }),
  ).translate(0, 0, 0.13);
}

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { follow: 'pin', beside: ['rail', 'runner', 'chain'], without: ['case', 'cover'] },
  parts: [
    { name: 'rail', material: 'solid', castsShadow: false, geometry: track() },
    { name: 'case', material: 'solid', castsShadow: false, position: new Vector3(box.x, 0, 0), geometry: board() },
    { name: 'cover', material: 'solid', castsShadow: false, parent: 'case', position: new Vector3(-HINGE, box.foot, BOARD - 0.05), geometry: cover() },
    { name: 'runner', material: 'solid', castsShadow: false, position: new Vector3(box.x, rail, z), geometry: runner() },
    // One metre of chain, which the animation makes as long as it has to be.
    { name: 'chain', material: 'solid', castsShadow: false, parent: 'runner', position: new Vector3(0, -0.5, -0.36), geometry: ink(rod([[0, 0, 0], [0, -1, 0]], 0.07, { sides: 5 }), 'plum') },
    { name: 'pin', material: 'solid', parent: 'runner', position: new Vector3(0, pivot - rail, 0), geometry: pin() },
    { name: 'left', material: 'solid', parent: 'pin', geometry: half() },
    { name: 'right', material: 'solid', parent: 'pin', geometry: half().rotateY(Math.PI) },
  ],
});

export default build;
