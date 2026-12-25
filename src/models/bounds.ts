/** Sizing up models: where parts rest, how much room they take, how many triangles they have. */
import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { Model, ModelPart } from './types.ts';

/** Where a part rests relative to its parent. */
export function restMatrix(part: ModelPart): Matrix4 {
  return new Matrix4().compose(
    part.position ?? new Vector3(),
    new Quaternion().setFromEuler(part.rotation ?? new Euler()),
    new Vector3(1, 1, 1),
  );
}

/** Where each part rests in the model's own space, in the order of the parts. */
export function restMatrices(parts: readonly ModelPart[]): Matrix4[] {
  const byName = new Map<string, Matrix4>();
  return parts.map((part) => {
    const matrix = restMatrix(part);
    const parent = part.parent === undefined ? undefined : byName.get(part.parent);
    if (parent) matrix.premultiply(parent);
    byName.set(part.name, matrix);
    return matrix;
  });
}

/** Every vertex of a model at rest. The next one reuses the vector. */
function* verticesOf({ parts }: Model): Generator<Vector3> {
  const point = new Vector3();
  const rest = restMatrices(parts);
  for (const [i, { geometry }] of parts.entries()) {
    const position = geometry.getAttribute('position');
    for (let v = 0; v < position.count; v++) yield point.fromBufferAttribute(position, v).applyMatrix4(rest[i]!);
  }
}

/** The room a model takes at rest. Measured from every vertex, so turned parts are exact. */
export function boundsOf(model: Model): Box3 {
  const box = new Box3();
  for (const vertex of verticesOf(model)) box.expandByPoint(vertex);
  return box;
}

/** How far a model at rest reaches from an upright axis, whichever way it is turned around that. */
export function reachFrom(axis: Vector3, model: Model): number {
  let reach = 0;
  for (const { x, z } of verticesOf(model)) reach = Math.max(reach, Math.hypot(x - axis.x, z - axis.z));
  return reach;
}

export function trianglesIn(geometry: BufferGeometry): number {
  return (geometry.index ?? geometry.getAttribute('position')).count / 3;
}
