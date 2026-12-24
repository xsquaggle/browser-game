/** Pieces that every machine shares, so that the shed reads as the work of one maker. */
import type { BufferGeometry } from 'three';
import { around, block, curve, ink, join, plate, rod, turned } from '../kit.ts';

/**
 * Where the strip of land runs through a machine. The origin is the surface of flat
 * ground in the middle of a bay, +x is the way the land moves, and +z faces the player.
 */
export const BAY = {
  /** One bay, along the strip. Nothing sticks out further than half of it. */
  length: 4,
  /** Land reaches this far to each side. */
  halfStrip: 3,
  /** Feet stand on the rails that carry the strip, this far out and this far down. */
  rail: 3.45,
  footing: -0.62,
  /** Nothing is taller, or land hanging from the run above would hit it. */
  ceiling: 4.6,
  /** A tool must clear this much standing land when it is not working. */
  headroom: 2.1,
} as const;

/** Every machine carries its peg drum at the same place, so the shed reads as a row of clocks. */
export const PEG_DRUM = { x: 0, y: 3.68, z: 3.78, radius: 0.9, pegRing: 0.6, pegs: 8 } as const;

/** Every machine lights its own work. The light rig puts the cone at this lamp. */
export const WORK_LAMP = { x: 1.2, y: 4.2, z: 0.9 } as const;

/** Bracket, axle and pointer for the peg drum. Belongs to the part that stands still. */
export function pegDrumMount(): BufferGeometry[] {
  const { x, y, z, radius } = PEG_DRUM;
  return [
    ink(turned([[0.34, -0.36], [0.34, -0.12], [0.22, -0.08], [0, -0.08]], 20).rotateX(Math.PI / 2).translate(x, y, z), 'bottle'),
    // The pointer hangs over the peg that is being read.
    ink(plate([[-0.17, 0.12], [0.17, 0.12], [0.13, -0.04], [0, -0.3], [-0.13, -0.04]], 0.12, { bevel: 0.025 }).translate(x, y + radius + 0.02, z + 0.2), 'brass'),
    // Up behind the drum from the machine's own frame, then forward over the rim.
    ink(rod([[x, y, BAY.rail], [x, y + radius - 0.1, BAY.rail], [x, y + radius + 0.08, BAY.rail + 0.18], [x, y + radius + 0.08, z + 0.2]], 0.075, { bend: true, sides: 8, steps: 12 }), 'bottle'),
  ];
}

/** Hood of the work lamp with its bracket. The bulb is separate, because it goes out. */
export function workLamp(from: readonly [number, number, number]): BufferGeometry[] {
  const { x, y, z } = WORK_LAMP;
  return [
    ink(turned([[0.46, -0.02], [0.47, 0.02], ...curve([[0.42, 0.08], [0.3, 0.2], [0.14, 0.27], [0.1, 0.36]], 3), [0, 0.38]], 22).translate(x, y, z), 'bottle', { tone: 0.15 }),
    ink(turned([[0.13, 0.33], [0.15, 0.36], [0.13, 0.4]], 14).translate(x, y, z), 'brass'),
    ink(rod([from, [x, y + 0.62, z], [x, y + 0.36, z]], 0.05, { bend: true, sides: 7 }), 'bottle'),
  ];
}

export function lampBulb(): BufferGeometry {
  const { x, y, z } = WORK_LAMP;
  return ink(turned([[0, -0.1], [0.12, -0.08], [0.2, 0.02], [0.4, 0.03], [0, 0.05]], 16).translate(x, y, z), 'bulb');
}

/** A cast hand wheel lying flat, for screws and brakes. */
export function handWheel(radius: number): BufferGeometry[] {
  const rim = radius * 0.13;
  return [
    ink(turned([[radius - rim * 2, 0], [radius - rim, -rim * 0.7], [radius, 0], [radius - rim, rim * 0.7], [radius - rim * 2, 0]], 24), 'vermilion'),
    ...around(4, () => block(rim * 1.3, rim * 0.9, radius - rim, { bevel: 0.012 }).translate(0, -rim * 0.45, radius / 2)).map((g) => ink(g, 'vermilion')),
    ink(turned([[rim * 1.9, -rim], [rim * 1.9, rim], [rim, rim * 1.7], [0, rim * 1.7]], 14), 'brass'),
  ];
}

/** Hexagon bolt heads round a circle, facing +z. */
export function bolts(count: number, ring: number, size: number, z: number): BufferGeometry {
  return join(
    ...around(count, () => turned([[size, 0], [size * 0.86, size * 0.55], [0, size * 0.55]], 6).rotateX(Math.PI / 2).translate(0, ring, z), 'z').map((g) => ink(g, 'brass')),
  );
}
