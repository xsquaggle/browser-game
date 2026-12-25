import { BufferAttribute, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat } from 'three';
import type { BufferGeometry, Matrix4, Object3D } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialFor } from '../techart/materials.ts';
import type { Placement } from '../techart/materials.ts';

/** Joints that all crowds together may have. */
const COLUMNS = 128;
const ROWS = 8;
/** Texels per joint: the columns of its matrix. */
const TEXELS = 4;

/** Someone in a crowd: the pieces that move on their own, and a constant for small differences in tone. */
export interface Member {
  pieces: readonly BufferGeometry[];
  seed: number;
}

const poses = new DataTexture(new Float32Array(COLUMNS * TEXELS * ROWS * 4), COLUMNS * TEXELS, ROWS, RGBAFormat, FloatType);
poses.minFilter = poses.magFilter = NearestFilter;

const placement: Placement = {
  name: 'crowd',
  uniforms: { crowdPoses: { value: poses } },
  glsl: /* glsl */ `
    uniform highp sampler2D crowdPoses;
    /** Which row and which place in it. */
    attribute vec2 joint;

    void place(inout vec3 position, inout vec3 normal) {
      ivec2 texel = ivec2(int(joint.y + 0.5) * ${TEXELS}, int(joint.x + 0.5));
      vec3 x = texelFetch(crowdPoses, texel, 0).xyz;
      vec3 y = texelFetch(crowdPoses, texel + ivec2(1, 0), 0).xyz;
      vec3 z = texelFetch(crowdPoses, texel + ivec2(2, 0), 0).xyz;
      vec3 at = texelFetch(crowdPoses, texel + ivec2(3, 0), 0).xyz;
      position = at + x * position.x + y * position.y + z * position.z;
      // What is folded away has no size, and must not divide by it.
      normal = x * (normal.x / max(dot(x, x), 1e-6)) + y * (normal.y / max(dot(y, y), 1e-6)) + z * (normal.z / max(dot(z, z), 1e-6));
    }
  `,
};

/**
 * Draws many different models that move in many pieces in one draw call. For people: no two look
 * alike, so copies of one geometry would not help. Every vertex knows its joint, and the
 * shader looks up where that joint is. Nobody in a crowd casts a shadow.
 */
export class Crowd {
  readonly #mesh: Mesh;
  readonly #row: number;
  readonly #joints: number;
  #next = 0;

  /** Two crowds that show at the same time need a `row` each. */
  constructor(parent: Object3D, row: number, members: readonly Member[]) {
    const pieces = members.flatMap(({ pieces, seed }) => pieces.map((geometry) => ({ geometry, seed })));
    if (row >= ROWS || pieces.length > COLUMNS) throw new Error('This crowd is too large');
    this.#row = row;
    this.#joints = pieces.length;
    const merged = mergeGeometries(pieces.map(({ geometry, seed }, joint) => jointed(geometry, row, joint, seed)));
    if (!merged) throw new Error('Could not merge a crowd');
    this.#mesh = new Mesh(merged, materialFor('solid', placement).surface);
    this.#mesh.receiveShadow = true;
    this.#mesh.name = 'passengers';
    // The mesh stands at the origin, wherever its people are.
    this.#mesh.frustumCulled = false;
    this.#mesh.visible = false;
    parent.add(this.#mesh);
  }

  begin(): void {
    this.#next = 0;
  }

  /** Says where the next piece is, in the order in which they were handed in. */
  add(pose: Matrix4): void {
    if (this.#next === this.#joints) throw new Error('More poses than pieces');
    pose.toArray(poses.image.data as Float32Array, (this.#row * COLUMNS + this.#next) * TEXELS * 4);
    this.#next += 1;
  }

  /** Shows the crowd if anybody was added. It is all or nobody. */
  end(): void {
    this.#mesh.visible = this.#next > 0;
    if (this.#next === 0) return;
    if (this.#next < this.#joints) throw new Error('Fewer poses than pieces');
    poses.needsUpdate = true;
  }
}

/** A copy of a piece in which every vertex knows its joint. */
function jointed(geometry: BufferGeometry, row: number, joint: number, seed: number): BufferGeometry {
  const copy = geometry.index ? geometry.clone() : mergeVertices(geometry);
  const { count } = copy.getAttribute('position');
  const joints = new Uint8Array(count * 2);
  const looks = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    joints.set([row, joint], i * 2);
    looks.set([0, 0, 0, Math.round(seed * 255)], i * 4);
  }
  copy.setAttribute('joint', new BufferAttribute(joints, 2));
  copy.setAttribute('instanceLook', new BufferAttribute(looks, 4, true));
  return copy;
}
