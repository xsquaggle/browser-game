/** What every fitting is fixed with, so that all of them read as the work of one maker. */
import { Euler, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { ink, join, turned } from '../kit.ts';
import type { ModelPart } from '../types.ts';

/** The front of the sills, which fittings lie against, and how thick the plates are that do. */
export const FACE = { z: 3.88, thick: 0.13 };
/** Where a frame stands that carries something below the sill. The line shaft runs through behind it, at z = 4.6. */
export const FRONT = { z: 4.84, thick: FACE.thick };

let nut: BufferGeometry | null = null;

/**
 * A brass cap nut, standing on y = 0. There is only one in the whole works, because
 * parts that share a geometry also share a draw call.
 */
export function brassNut(): BufferGeometry {
  nut ??= ink(turned([[0.15, 0], [0.15, 0.11], [0.08, 0.2], [0, 0.21]], 6), 'brass', { tone: 0.12 });
  return nut;
}

type Spots = readonly [Spot, Spot];
type Spot = readonly [x: number, y: number];

/** The two nuts that hold a fitting on, at these spots on its plate. The animation `nuts` spins them down. */
export function nutsAt(plate: Readonly<typeof FACE>, ...spots: Spots): ModelPart[] {
  return spots.map(([x, y], i) => ({
    name: `nut-${i}`,
    material: 'solid',
    castsShadow: false,
    position: new Vector3(x, y, plate.z + plate.thick),
    rotation: new Euler(Math.PI / 2, 0, 0),
    geometry: brassNut(),
  }));
}

/** Two stout sleeves from the sill to a frame at FRONT, one behind each nut. They pass over the line shaft. */
export function sleeves(...spots: Spots): BufferGeometry {
  return join(...spots.map(([x, y]) =>
    ink(turned([[0, FACE.z - 0.04], [0.17, FACE.z - 0.04], [0.17, FRONT.z + 0.02]], 5).rotateX(Math.PI / 2).translate(x, y, 0), 'bottle')));
}

/** A box with sharp edges around the origin, for pieces too small to show a cut edge. Open ones have no top and bottom. */
export function smallBox(width: number, height: number, depth: number, open = false): BufferGeometry {
  const half = height / 2;
  const sides = [[Math.SQRT1_2, -half], [Math.SQRT1_2, half]] as [number, number][];
  return turned(open ? sides : [[0, -half], ...sides, [0, half]], 4).rotateY(Math.PI / 4).scale(width, 1, depth);
}
