/**
 * The last bit of the loose end, which lies over the beginning of the strip: blank paper on blank
 * paper. Without its cut edge, a hard lilac line, nobody could tell where one sheet ends and the
 * other begins.
 */
import { Mesh } from 'three';
import type { BufferGeometry, Matrix4, Object3D } from 'three';
import { ink, join } from '../../../models/kit.ts';
import { STRIP_WIDTH } from '../../../models/measures.ts';
import { surface } from '../../../models/parts/ironwork.ts';
import { materialFor } from '../../../techart/materials.ts';

/** Metres that it lies over the other end. */
export const LAP = 0.22;
/** How wide the line along its edge is. It is wide enough to be seen across the cellar. */
const LINE = 0.12;
/** Where it begins to rise from its own strip, and how high it lies then. */
const FROM = -0.5;
const HIGH = 0.07;

/** Across the strip, a little wider than the land, whose sides it would flicker with. */
const HALF = STRIP_WIDTH / 2 + 0.012;

const height = (x: number): number => 0.012 + HIGH * Math.min(1, Math.max(0, (x - FROM) / -FROM));

/** The upper side from here to there, and both edges, down over the sides of the land. */
function flap(from: number, to: number): BufferGeometry[] {
  const at = (u: number) => from + (to - from) * u;
  const side = (z: number) => surface(6, 1, (u, v) => {
    const up = z > 0 ? v : 1 - v;
    return [at(u), height(at(u)) * up - 0.02 * (1 - up), z];
  });
  return [surface(6, 1, (u, v) => [at(u), height(at(u)), (0.5 - v) * HALF * 2]), side(HALF), side(-HALF)];
}

function shape(): BufferGeometry {
  const line = [...flap(LAP, LAP + LINE), surface(1, 1, (u, v) => [LAP + LINE, u * height(LAP), (v - 0.5) * HALF * 2])];
  // The lamp must not find it, or it would be as white as the paper. Turned like this, it has the lilac of a cut edge.
  for (const { attributes: { normal } } of line) for (let i = 0; i < normal!.count; i++) normal!.setXYZ(i, 0.2, -0.1, 0.97);
  return join(...flap(FROM, LAP).map((piece) => ink(piece, 'paper')), ...line.map((piece) => ink(piece, 'lilac', { tone: -0.12 })));
}

export class Lap {
  readonly #mesh = new Mesh(shape(), materialFor('solid').surface);

  constructor(parent: Object3D) {
    this.#mesh.receiveShadow = true;
    this.#mesh.matrixAutoUpdate = false;
    this.#mesh.frustumCulled = false;
    parent.add(this.#mesh);
  }

  /** `at` is the end of the strip, or null while there is none. */
  sync(at: Matrix4 | null): void {
    this.#mesh.visible = at !== null;
    if (!at) return;
    this.#mesh.matrix.copy(at);
    this.#mesh.matrixWorldNeedsUpdate = true;
  }

  dispose(): void {
    this.#mesh.removeFromParent();
    this.#mesh.geometry.dispose();
  }
}
