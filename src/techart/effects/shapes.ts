import { BufferGeometry, ExtrudeGeometry, Shape } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** Smooth round the side, sharp at the edge, like everything else in the game. */
export const crisp = (geometry: BufferGeometry): BufferGeometry => toCreasedNormals(geometry, 0.7);

/** Flat, cut out along a line of points, lying in x and y with its middle at z = 0. */
export function cutOut(points: readonly (readonly [number, number])[], thickness: number): BufferGeometry {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return crisp(new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).translate(0, 0, -thickness / 2));
}

/** A star with straight sides, one point up. */
export function star(points: number, outer: number, inner: number): [number, number][] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer, a = Math.PI / 2 + (i * Math.PI) / points;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}
