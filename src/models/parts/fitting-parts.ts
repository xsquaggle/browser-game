/** What every fitting is fixed with, so that all of them read as the work of one maker. */
import { Euler, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { ink, turned } from '../kit.ts';
import type { ModelPart } from '../types.ts';

/** The front of the sills, which fittings lie against, and how thick the plates are that do. */
export const FACE = { z: 3.88, thick: 0.13 };

let nut: BufferGeometry | null = null;

/**
 * A brass cap nut, standing on y = 0. There is only one in the whole works, because
 * parts that share a geometry also share a draw call.
 */
export function brassNut(): BufferGeometry {
  nut ??= ink(turned([[0.15, 0], [0.15, 0.11], [0.08, 0.2], [0, 0.21]], 6), 'brass', { tone: 0.12 });
  return nut;
}

/** The two nuts that hold a fitting on, at these spots on its plate. fittingNut() spins them down. */
export function nutsAt(...spots: readonly [readonly [x: number, y: number], readonly [x: number, y: number]]): ModelPart[] {
  return spots.map(([x, y], i) => ({
    name: `nut-${i}`,
    material: 'solid',
    castsShadow: false,
    position: new Vector3(x, y, FACE.z + FACE.thick),
    rotation: new Euler(Math.PI / 2, 0, 0),
    geometry: brassNut(),
  }));
}

/** A box with sharp edges around the origin, for pieces too small to show a cut edge. Open ones have no top and bottom. */
export function smallBox(width: number, height: number, depth: number, open = false): BufferGeometry {
  const half = height / 2;
  const sides = [[Math.SQRT1_2, -half], [Math.SQRT1_2, half]] as [number, number][];
  return turned(open ? sides : [[0, -half], ...sides, [0, half]], 4).rotateY(Math.PI / 4).scale(width, 1, depth);
}
