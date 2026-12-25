/** How colour gets into a geometry, and what else a vertex may carry. Models take these from src/models/kit.ts. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkNumber } from './inks.ts';
import type { InkName, LiveryName } from './inks.ts';

/** A value for the whole geometry, or one worked out from each vertex as built. */
type PerVertex = number | ((at: Vector3, facing: Vector3) => number);

export interface InkOptions {
  /** -1 to 1. Pushes the surface toward shade or light. Varied over a face, it sprays grain. */
  tone?: PerVertex;
  /** A second ink, and how far to go over to it, 0 to 1. The change is sprayed. */
  to?: InkName | LiveryName;
  blend?: PerVertex;
}

/** Gives a geometry its ink. The only way colour gets into a model. */
export function ink(geometry: BufferGeometry, name: InkName | LiveryName, options: InkOptions = {}): BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const data = new Uint8Array(position.count * 4);
  const first = inkNumber(name);
  const second = inkNumber(options.to ?? name);
  const at = new Vector3();
  const facing = new Vector3();
  const read = (value: PerVertex | undefined): number => {
    if (value === undefined) return 0;
    return typeof value === 'number' ? value : value(at, facing);
  };
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    facing.fromBufferAttribute(normal, i);
    const tone = Math.max(-1, Math.min(1, read(options.tone)));
    const blend = Math.max(0, Math.min(1, read(options.blend)));
    data.set([first, 128 + Math.round(tone * 127), second, Math.round(blend * 255)], i * 4);
  }
  geometry.setAttribute('ink', new BufferAttribute(data, 4));
  return geometry;
}

/**
 * Lets a piece swing while the hall shakes: it hangs from `pivot`, and its weight lies `length` metres from there.
 * A longer one swings more slowly. Give every piece of one hanging thing the same two values, and call it last,
 * when the piece is where it belongs: moving the geometry afterwards leaves the pivot behind.
 */
export function hung(geometry: BufferGeometry, pivot: readonly [x: number, y: number, z: number], length: number): BufferGeometry {
  if (!(length > 0)) throw new Error('What hangs needs a length to hang on');
  const data = new Float32Array(geometry.getAttribute('position').count * 4);
  for (let i = 0; i < data.length; i += 4) data.set([pivot[0], pivot[1], pivot[2], length], i);
  geometry.setAttribute(SWAY, new BufferAttribute(data, 4));
  return geometry;
}

/** The attribute that hung() writes: where a vertex hangs from, and on what length. No length means that it does not swing. */
const SWAY = 'sway';

/** Joins inked geometries into one, so that they draw together. */
export function join(...pieces: BufferGeometry[]): BufferGeometry {
  const swings = pieces.some((piece) => piece.hasAttribute(SWAY));
  const flat = pieces.map((piece) => {
    if (!piece.hasAttribute('ink')) throw new Error('ink() every piece before join()');
    const plain = piece.index ? piece.toNonIndexed() : piece;
    for (const name of Object.keys(plain.attributes)) {
      if (!['position', 'normal', 'ink', SWAY].includes(name)) plain.deleteAttribute(name);
    }
    // Every piece of a model that has something hanging says whether it swings.
    if (swings && !plain.hasAttribute(SWAY)) plain.setAttribute(SWAY, new BufferAttribute(new Float32Array(plain.getAttribute('position').count * 4), 4));
    return plain;
  });
  const merged = mergeGeometries(flat);
  if (!merged) throw new Error('Could not join these pieces');
  return mergeVertices(merged);
}
