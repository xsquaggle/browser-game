/** Small helpers shared by model files. Modeling owns and extends this. */
import { BufferAttribute, Color } from 'three';
import type { BufferGeometry, ColorRepresentation } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paints a whole geometry one color through its vertex colors, and returns it. */
export function paint(geometry: BufferGeometry, color: ColorRepresentation): BufferGeometry {
  const { r, g, b } = new Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** Joins painted geometries into one, so that they draw together. */
export function join(geometries: BufferGeometry[]): BufferGeometry {
  // Merging needs matching attributes. Some built-in shapes are indexed and some are not.
  const flat = geometries.map((geometry) => {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry;
    plain.deleteAttribute('uv');
    return plain;
  });
  const merged = mergeGeometries(flat);
  if (!merged) throw new Error('Could not merge: paint() every geometry before join()');
  return merged;
}
