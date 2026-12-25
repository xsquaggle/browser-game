/**
 * Wheels that carry the strip. They are the driving wheels of a locomotive, enlarged: a brass rim,
 * tapered dark spokes, a crank pin, and opposite the pin a red crescent of balance weight. The
 * crescent lets you see from afar that the wheel turns, which equal spokes do not.
 */
import { Shape, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { around, block, ink, join, plate, turned } from '../kit.ts';
import { CELL } from '../measures.ts';
import { bolts } from './machine-parts.ts';
import { arc } from './ironwork.ts';

export interface WheelShape {
  /** From the axle to the strip's surface. */
  radius: number;
  /** Where the two halves stand, either side of the strip. Smaller for a narrow strip. */
  half: number;
  spokes: number;
  /** Cells between two dogs, the brass blocks that grip the strip's edge. */
  dogs: number;
  /** How far they stand out, and how deep they are. The Great Wheel's are the teeth that its pinion bites on. */
  dog?: { high: number; deep: number };
  /** The passengers must not see that the land goes round a wheel: this keeps the far half, or both, below the strip. */
  hidden?: 'far' | 'both';
  /** Thickness of the rim, seen from the front. */
  rim: number;
  hub: number;
}

/** Out to this share of the radius the spokes lie in the shade of the hub. */
const SHADE = 0.4;

/** One half, facing +z, with its back at z = 0. */
function half({ radius, spokes, dogs, dog, rim, hub }: WheelShape): BufferGeometry[] {
  const outer = radius + 0.06;
  const inner = outer - rim;
  const sides = Math.round(48 + radius * 6);
  const step = 360 / spokes;
  // The weight is a moon on the wane: thick in the middle, and nothing at its tips.
  const reach = Math.max(1.5, spokes * 0.17) * step;
  const tip = [Math.sin((reach * Math.PI) / 180) * (inner + 0.03), Math.cos((reach * Math.PI) / 180) * (inner + 0.03)] as const;
  const deep = inner - (inner - hub) * 0.28;
  // Its inner edge is part of a wider circle through both tips and that depth.
  const rise = deep - tip[1];
  const wide = (tip[0] ** 2 + rise ** 2) / (2 * rise);
  const turn = (Math.asin(tip[0] / wide) * 180) / Math.PI;
  const crescent = [...arc(0, 0, inner + 0.03, 90 - reach, 90 + reach, 18), ...arc(0, deep - wide, wide, 90 + turn, 90 - turn, 12).slice(1, -1)];
  const pin = hub + (inner - hub) * 0.3;
  return [
    // The rim: a broad tyre with a raised lip that holds the land's edge.
    ink(turned([[inner, 0.02], [outer, 0], [outer, 0.2], [outer - 0.07, 0.27], [inner + rim * 0.55, 0.27], [inner + rim * 0.45, 0.2], [inner + 0.04, 0.2], [inner, 0.15], [inner, 0.02]], sides).rotateX(Math.PI / 2), 'brass'),
    ...around(spokes, () => spoke(hub, inner, radius), 'z').map((g) =>
      ink(g, 'plum', { tone: ({ x, y }) => (Math.hypot(x, y) < radius * SHADE ? -0.42 : 0.2) })),
    ink(plate(new Shape(crescent.map(([x, y]) => new Vector2(x, y))), 0.26, { bevel: 0.06 }).translate(0, 0, 0.17), 'vermilion', { tone: 0.06 }),
    ...grips(radius, outer, dogs, dog),
    // The hub is stepped and capped, and carries the crank pin.
    ink(turned([[hub * 1.3, 0], [hub * 1.3, 0.3], [hub * 1.14, 0.4], [hub * 0.86, 0.4], [hub * 0.8, 0.52], [hub * 0.56, 0.52], [hub * 0.5, 0.44], [hub * 0.42, 0.44], [hub * 0.36, 0.68], [0, 0.74]], 32).rotateX(Math.PI / 2), 'brass', { tone: 0.14 }),
    bolts(8, hub * 0.99, hub * 0.07, 0.4),
    ink(plate([[-hub * 0.5, -hub], [hub * 0.5, -hub], [hub * 0.42, -pin], ...arc(0, -pin, hub * 0.42, 0, -180, 10), [-hub * 0.42, -pin]].reverse() as [number, number][], 0.3, { bevel: 0.06 }).translate(0, 0, 0.2), 'vermilion', { tone: 0.1 }),
    ink(turned([[hub * 0.26, 0.3], [hub * 0.26, 0.62], [hub * 0.2, 0.7], [0, 0.7]], 18).rotateX(Math.PI / 2).translate(0, -pin, 0), 'brass', { tone: 0.14 }),
  ];
}

/** Blocks around the rim, one for every few slats of the strip and in step with them. */
function grips(radius: number, outer: number, dogs: number, { high, deep } = { high: 0.2, deep: 0.2 }): BufferGeometry[] {
  const count = Math.round((radius * 2 * Math.PI) / CELL / dogs);
  return Array.from({ length: count }, (_, i) =>
    ink(block(0.3, high, deep, { bevel: 0.03, taper: [0.62, 0.9] }).translate(0, outer - 0.03, 0.12).rotateZ(((i + 0.5) / count) * Math.PI * 2), 'brass', { tone: 0.1 }));
}

/** Wide at the hub, narrow at the rim, and leaning out towards the hub so that its face catches light. */
function spoke(hub: number, inner: number, radius: number): BufferGeometry {
  const foot = hub * 0.38;
  const tip = radius * 0.017 + 0.05;
  const right: [number, number][] = [[foot, hub * 0.8]];
  // Two points close together, between which it goes from shade to light.
  for (const share of [SHADE - 0.05, SHADE + 0.03]) {
    const y = radius * share;
    right.push([foot + ((y - hub * 0.8) / (inner - 0.22 - hub * 0.8)) * (tip * 1.25 - foot), y]);
  }
  right.push([tip * 1.25, inner - 0.22], [tip * 2, inner + 0.03]);
  return plate([...right, ...right.map(([x, y]) => [-x, y] as [number, number]).reverse()], 0.17, { bevel: 0.045 }).translate(0, 0, 0.13);
}

/** Both halves on one axle, seen from the front and from behind. */
export function drivingWheel(shape: WheelShape): BufferGeometry {
  // How far the grips stand over the strip, and as much again below it.
  const low = (shape.radius - 0.05) / (shape.radius + 0.24);
  const shrink = (hidden: boolean) => (hidden ? low : 1);
  const front = join(...half(shape)).scale(shrink(shape.hidden === 'both'), shrink(shape.hidden === 'both'), 1).translate(0, 0, shape.half);
  // Turned around rather than mirrored, so that the crescents stay level with one another.
  const behind = join(...half(shape)).scale(shrink(shape.hidden !== undefined), shrink(shape.hidden !== undefined), 1).rotateY(Math.PI).translate(0, 0, -shape.half);
  const axle = shape.hub * 0.42;
  return join(front, behind, ink(turned([[axle, -shape.half - 0.05], [axle, shape.half + 0.05]], 20).rotateX(Math.PI / 2), 'bottle', { tone: -0.1 }));
}

/**
 * A ring around the outside of land that faces the axle, with nothing in the way of it. It is plain,
 * dark and only in front, so that nobody takes it for a second wheel inside the Great one.
 */
export function ringWheel({ radius, half: at, rim }: Pick<WheelShape, 'radius' | 'half' | 'rim'>): BufferGeometry {
  const inner = radius + 0.06;
  const outer = inner + rim;
  const sides = Math.round(48 + radius * 6);
  return ink(turned([[inner, 0], [outer, 0], [outer, 0.2], [outer - 0.06, 0.26], [inner + 0.06, 0.26], [inner, 0.2], [inner, 0]], sides).rotateX(Math.PI / 2), 'vermilion', { tone: -0.5 }).translate(0, 0, at);
}
