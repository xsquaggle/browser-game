/**
 * The shed as it is seen from the page outside: a great arched front with one door in it, a glazed
 * roof behind, and rows of windows. Only what shows through the doors is inside it.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate, rod, turned } from '../kit.ts';
import type { InkName } from '../../techart/style/inks.ts';
import { arc, archway, pathOf, ring, sheet, slab, surface } from './ironwork.ts';
import { ARCH_STEPS, DOOR, SHED } from './shed-measures.ts';

type Point = [number, number];

/** The hall in cross-section: straight walls, and half an ellipse over them. */
export const HALL = { middle: 1, half: 31.5, spring: 21, crown: 47 } as const;
/** The outer face of the front wall. The great doors hang just inside of it. */
const FRONT = SHED.left - 0.7;
/** Roof and walls begin inside the front wall, or the sun shines in between them. */
const BEHIND = FRONT + 0.1;
const END = SHED.right + 0.5;
const BAYS = Math.round((SHED.right - SHED.left) / SHED.pitch);

/** A point of the cross-section, from the foot of the far wall at 0 over the crown to the near one at 1. */
export function section(at: number, out = 0): Point {
  const angle = Math.PI * (1 - at);
  return [HALL.middle + Math.cos(angle) * (HALL.half + out), HALL.spring + Math.sin(angle) * (HALL.crown - HALL.spring + out)];
}

/** Outline of the hall seen from its front, `inside` metres within the edge, against the clock. */
export function outline(inside: number, steps: number, foot: number = SHED.ground): Point[] {
  const curve = Array.from({ length: steps + 1 }, (_, i) => section(1 - i / steps, -inside));
  return [[HALL.middle + HALL.half - inside, foot], ...curve, [HALL.middle - HALL.half + inside, foot]];
}

/** What lies between two arches that stand on the same ground, given against the clock. */
export const between = (outer: readonly Point[], inner: readonly Point[]): Point[] => [...outer, ...[...inner].reverse()];

/** Turns something built facing +z, with x for the building's z, to look out of the front. */
const outOfFront = (geometry: BufferGeometry): BufferGeometry => geometry.rotateY(-Math.PI / 2).translate(FRONT, 0, 0);

/** `plain` leaves out what falls apart into thin lines when the front lies in the shade, far away. */
function front(plain = false): BufferGeometry {
  const doorway = (more: number) => archway(DOOR.width + more * 2, SHED.ground, DOOR.crown + more, ARCH_STEPS).map(([x, y]): Point => [x + DOOR.z, y]);
  const pieces = [
    ink(plate(between(outline(0.8, 30), doorway(0)), 0.7, { bevel: 0 }), 'dusk', { tone: 0 }),
    // The edge of the roof, a broad pale arch, which is what the hall is known by from far away.
    ink(plate(between(outline(-0.9, 40), outline(1.5, 40)), 2.4, { bevel: 0.16 }).translate(0, 0, 0.45), 'paper', { tone: 0 }),
    ...(plain ? [] : [ink(plate(between(outline(2.6, 32), outline(3.1, 32)), 1.0, { bevel: 0.1 }), 'dusk', { tone: 0.3 })]),
    // Stone around the doorway.
    ink(plate(between(doorway(1.5), doorway(0.02)), 1.6, { bevel: plain ? 0 : 0.14 }).translate(0, 0, 0.1), 'navy', { tone: 0.1 }),
    ink(block(2.0, 2.4, 2.1, { bevel: 0.14, taper: 1.25 }).translate(DOOR.z, DOOR.crown + 0.2, 0.2), 'navy', { tone: 0.3 }),
  ];
  // A flat pier on either side, tied by a cornice.
  if (!plain) {
    const course = 15.6;
    pieces.push(
      ink(block(26, 0.8, 1.1, { bevel: 0.12 }).translate(HALL.middle, course, 0.4), 'dusk', { tone: 0.35 }),
      ...[-1, 1].flatMap((side) => {
        const x = HALL.middle + side * 12.2;
        return [
          ink(block(2.2, course - SHED.ground, 0.8, { bevel: 0.1 }).translate(x, SHED.ground, 0.4), 'dusk', { tone: 0.2 }),
          ink(block(2.9, 0.8, 1.3, { bevel: 0.12 }).translate(x, course - 0.4, 0.5), 'dusk', { tone: 0.35 }),
        ];
      }),
    );
  }
  // The Great Wheel in stone. Whoever comes here for the first time cannot know yet what it means.
  const wheel = (g: BufferGeometry) => g.translate(HALL.middle, 26.2, 0.45);
  pieces.push(
    wheel(ink(ring(6.6, 5.7, 0.7, 40, 0.1), 'paper', { tone: 0 })),
    wheel(ink(ring(1.5, 0.5, 0.9, 18, 0.1), 'paper', { tone: 0 })),
    ...Array.from({ length: 12 }, (_, i) => wheel(ink(slab(0.5, 4.6, 0.5).translate(0, 1.3, 0).rotateZ((i / 12) * Math.PI * 2), 'paper', { tone: 0 }))),
  );
  // One lamp over the door.
  const lamp = (g: BufferGeometry) => g.translate(DOOR.z, DOOR.crown + 4.2, 0.3);
  pieces.push(
    lamp(ink(rod([[0, 0.9, 0], [0, 2.2, 0.8], [0, 2.4, 1.8], [0, 1.7, 2.6]], 0.16, { sides: 6, steps: 10, bend: true }), 'bottle')),
    lamp(ink(turned([[1.15, 0.85], [0.35, 1.5], [0.2, 1.8], [0, 1.8]], 18).translate(0, 0, 2.6), 'bottle', { tone: 0.2 })),
    lamp(ink(turned([[0, -1.3], ...arc(0, -0.1, 1.2, -75, 60, 10), [0.4, 1.0]] as Point[], 20).translate(0, 0, 2.6), 'glow')),
  );
  return outOfFront(join(...pieces));
}

/** One band of the roof along the whole hall, between two points of the cross-section. */
export function band(from: number, to: number, steps: number, name: InkName, tone: number, out = 0, ends: readonly [number, number] = [BEHIND, END]): BufferGeometry {
  return ink(surface(1, steps, (u, v) => {
    const [z, y] = section(to + (from - to) * v, out);
    return [ends[0] + (ends[1] - ends[0]) * u, y, z];
  }), name, { tone });
}

function roof(): BufferGeometry {
  const pieces = [band(0, 0.2, 5, 'navy', 0.1), band(0.2, 0.42, 5, 'pane', 0), band(0.42, 0.58, 4, 'navy', 0.1), band(0.58, 0.8, 5, 'pane', 0), band(0.8, 1, 5, 'navy', 0.1)];
  // The iron arches, one for each bay, and bars across the glass.
  for (let bay = 0; bay <= BAYS; bay++) {
    const x = Math.min(END - 0.6, Math.max(FRONT + 1.4, SHED.left + bay * SHED.pitch));
    const half = 0.55;
    pieces.push(
      band(0, 1, 24, 'dusk', 0.25, 0.4, [x - half, x + half]),
      ...[-1, 1].map((side) => ink(surface(24, 1, (u, v) => {
        const [z, y] = section(side > 0 ? 1 - u : u, 0.4 * v);
        return [x + side * half, y, z];
      }), 'dusk', { tone: 0 })),
    );
    if (bay < BAYS) for (const share of [1 / 3, 2 / 3]) for (const [a, b] of [[0.2, 0.42], [0.58, 0.8]] as const) pieces.push(band(a, b, 5, 'navy', 0.1, 0.12, [x + share * SHED.pitch - 0.14, x + share * SHED.pitch + 0.14]));
  }
  for (const at of [0.2, 0.31, 0.42, 0.58, 0.69, 0.8]) pieces.push(band(at - 0.004, at + 0.004, 1, 'dusk', 0.25, 0.2));
  // A lantern along the ridge lets the smoke out that was never made.
  const ridge = (g: BufferGeometry) => g.rotateY(Math.PI / 2).translate((FRONT + END) / 2 + 2, HALL.crown - 0.4, HALL.middle);
  const length = END - FRONT - 26;
  pieces.push(
    ridge(ink(block(6.4, 2.6, length, { bevel: 0.1 }), 'navy', { tone: 0.1 })),
    ridge(ink(plate([[-4.1, 2.5], [4.1, 2.5], [4.1, 2.8], [0, 4.6], [-4.1, 2.8]], length + 1.6, { bevel: 0.08 }), 'dusk', { tone: 0.2 })),
  );
  for (let bay = 1; bay < BAYS - 1; bay++) for (const side of [-1, 1]) pieces.push(ink(slab(6.6, 1.1, 0.1).translate(SHED.left + (bay + 0.6) * SHED.pitch, HALL.crown + 0.7, HALL.middle + side * 3.22), 'pane'));
  return join(...pieces);
}

/** A window in every bay of a long wall at `z`. `plain` is only the glass. */
export function windows(z: number, turn: number, plain = false): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  for (let bay = 0; bay < BAYS; bay++) {
    const at = (g: BufferGeometry, out: number) => g.translate(0, 0, out).rotateY(turn).translate(SHED.left + (bay + 0.5) * SHED.pitch, 0, z);
    const window = archway(4.6, 1.2, 12.4, 10);
    pieces.push(at(ink(sheet(window), 'pane'), 0.05));
    if (plain) continue;
    pieces.push(
      at(ink(plate(archway(5.6, 0.7, 12.9, 10), 0.5, { bevel: 0, holes: [pathOf([...window].reverse())] }), 'dusk', { tone: 0.3 }), 0.2),
      ...[-0.77, 0.77].map((bar) => at(ink(slab(0.16, 10.9, 0.16).translate(bar, 1.2, 0), 'navy'), 0.12)),
      ...[4, 6.8, 9.6].map((bar) => at(ink(slab(4.6, 0.16, 0.16).translate(0, bar, 0), 'navy'), 0.12)),
      at(ink(block(6.2, 0.5, 0.9, { bevel: 0.1 }).translate(0, 0.4, 0.2), 'dusk', { tone: 0.35 }), 0),
    );
  }
  return pieces;
}

/** The long walls, with a window in every bay. The back wall is plain, because nobody goes there. */
function walls(): BufferGeometry {
  const height = HALL.spring - SHED.ground;
  const [near, far] = [HALL.middle + HALL.half, HALL.middle - HALL.half];
  const long = END - BEHIND;
  const middle = (BEHIND + END) / 2;
  const side = (z: number, turn: number) => [
    ink(sheet([[-long / 2, 0], [long / 2, 0], [long / 2, height], [-long / 2, height]]).rotateY(turn).translate(middle, SHED.ground, z), 'dusk', { tone: 0 }),
  ];
  const pieces = [...side(near, 0), ...side(far, Math.PI)];
  pieces.push(ink(sheet(outline(0, 24).map(([z, y]): Point => [-z, y]).reverse()).rotateY(Math.PI / 2).translate(END, 0, 0), 'dusk', { tone: 0 }));
  pieces.push(...windows(near, 0), ...windows(far, Math.PI, true));
  for (let bay = 1; bay <= BAYS; bay++) {
    const x = Math.min(END - 0.9, SHED.left + bay * SHED.pitch);
    pieces.push(ink(block(1.8, height, 1.5, { bevel: 0.12, taper: 0.8 }).translate(x, SHED.ground, near + 0.3), 'dusk', { tone: 0.2 }));
  }
  pieces.push(ink(slab(long, 1.5, 0.7).translate(middle, SHED.ground, near + 0.2), 'navy', { tone: 0.1 }));
  pieces.push(ink(slab(long, 0.7, 0.9).translate(middle, HALL.spring - 0.5, near + 0.2), 'dusk', { tone: 0.35 }));
  return join(...pieces);
}

/** What can be seen through the open doors: a floor, moonlit windows across the hall, and the dark. */
function dark(): BufferGeometry {
  const [left, right] = [BEHIND, SHED.left + 44];
  const [far, near] = [DOOR.z - 20, DOOR.z + 9];
  const [foot, top] = [DOOR.sill - 0.05, 20];
  const pieces = [
    ink(surface(1, 1, (u, v) => [left + (right - left) * u, foot, near + (far - near) * v]), 'navy', { tone: -0.3 }),
    ink(sheet([[far, foot], [near, foot], [near, top], [far, top]]).rotateY(-Math.PI / 2).translate(right, 0, 0), 'navy', { tone: -0.9 }),
    ink(surface(1, 1, (u, v) => [left + (right - left) * u, foot + (top - foot) * v, far]), 'navy', { tone: -0.9 }),
    ink(surface(1, 1, (u, v) => [right + (left - right) * u, foot + (top - foot) * v, near]), 'navy', { tone: -0.9 }),
  ];
  pieces.push(ink(surface(1, 1, (u, v) => [left + (right - left) * u, top, far + (near - far) * v]), 'navy', { tone: -0.9 }));
  for (let x = left + 5; x < right; x += SHED.pitch / 2) {
    pieces.push(ink(sheet(archway(3.4, 1.2, 14)).translate(x, 0, far + 0.05), 'navy', { tone: 0 }));
    for (const bar of [-0.57, 0.57]) pieces.push(ink(slab(0.16, 12.6, 0.1).translate(x + bar, 1.2, far + 0.1), 'navy', { tone: -0.9 }));
    for (const bar of [4.2, 7.2, 10.2]) pieces.push(ink(slab(3.4, 0.16, 0.1).translate(x, bar, far + 0.1), 'navy', { tone: -0.9 }));
  }
  return join(...pieces);
}

export const outside = { front, roof, walls, dark };
