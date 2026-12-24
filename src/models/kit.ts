/** Shared shaping tools for model files. Every one returns a geometry ready for `ink()`. */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CurvePath,
  ExtrudeGeometry,
  LatheGeometry,
  LineCurve3,
  Path,
  Shape,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkNumber } from '../techart/style/inks.ts';
import type { InkName, LiveryName } from '../techart/style/inks.ts';

/** A value for the whole geometry, or one worked out from each vertex as built. */
type PerVertex = number | ((at: Vector3, facing: Vector3) => number);

export interface InkOptions {
  /** -1 to 1. Pushes the surface toward shade or light. Varied over a face, it sprays grain. */
  tone?: PerVertex;
  /** A second ink, and how far to go over to it, 0 to 1. The change is sprayed. */
  to?: InkName | LiveryName;
  blend?: PerVertex;
}

/** Below this angle two faces are one curved surface. Above it the edge between them is crisp. */
const CREASE = (40 * Math.PI) / 180;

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

/** Joins inked geometries into one, so that they draw together. */
export function join(...pieces: BufferGeometry[]): BufferGeometry {
  const flat = pieces.map((piece) => {
    if (!piece.hasAttribute('ink')) throw new Error('ink() every piece before join()');
    const plain = piece.index ? piece.toNonIndexed() : piece;
    for (const name of Object.keys(plain.attributes)) {
      if (!['position', 'normal', 'ink'].includes(name)) plain.deleteAttribute(name);
    }
    return plain;
  });
  const merged = mergeGeometries(flat);
  if (!merged) throw new Error('Could not join these pieces');
  return mergeVertices(merged);
}

/** Smooth where the surface curves, sharp where it folds. */
export function crease(geometry: BufferGeometry, angle = CREASE): BufferGeometry {
  geometry.deleteAttribute('uv');
  return toCreasedNormals(geometry, angle);
}

/** Rounds a few points into a smooth line, for profiles and outlines. */
export function curve(points: readonly (readonly [number, number])[], steps = 5): [number, number][] {
  const path = new SplineCurve(points.map(([x, y]) => new Vector2(x, y)));
  return path.getPoints(steps * (points.length - 1)).map(({ x, y }) => [x, y]);
}

/** Something turned on a lathe. The profile runs from bottom to top as [radius, height]. */
export function turned(profile: readonly (readonly [number, number])[], sides = 24, arc = Math.PI * 2): BufferGeometry {
  const points = profile.map(([radius, height]) => new Vector2(Math.max(radius, 1e-5), height));
  return dropSlivers(crease(new LatheGeometry(points, sides, -arc / 2, arc)));
}

export interface BlockOptions {
  /** Width of the cut along every edge. It catches the light, so no edge goes without. */
  bevel?: number;
  /** Size of the top compared with the bottom, across x and z. */
  taper?: number | readonly [x: number, z: number];
  /** How far the top is pushed over. */
  lean?: readonly [x: number, z: number];
}

/** A box standing on y = 0 with cut edges. */
export function block(width: number, height: number, depth: number, options: BlockOptions = {}): BufferGeometry {
  const { taper = 1, lean = [0, 0] } = options;
  const bevel = Math.min(options.bevel ?? 0.04, width / 2.01, height / 2.01, depth / 2.01);
  const [taperX, taperZ] = typeof taper === 'number' ? [taper, taper] : taper;
  const half = [width / 2, height / 2, depth / 2] as const;

  // Each corner has three points, one on each face that meets there.
  const corner = (sx: number, sy: number, sz: number, face: 0 | 1 | 2): Vector3 => {
    const p = [sx, sy, sz].map((s, axis) => s * (half[axis]! - (axis === face ? 0 : bevel)));
    const up = (p[1]! + half[1]) / height;
    return new Vector3(
      p[0]! * (1 + (taperX - 1) * up) + lean[0] * up,
      p[1]! + half[1],
      p[2]! * (1 + (taperZ - 1) * up) + lean[1] * up,
    );
  };

  const center = new Vector3(lean[0] / 2, height / 2, lean[1] / 2);
  const positions: number[] = [];
  const face = (points: Vector3[]) => {
    const [a, b, c] = points as [Vector3, Vector3, Vector3];
    const out = b.clone().sub(a).cross(c.clone().sub(a));
    if (out.dot(a.clone().sub(center)) < 0) points.reverse();
    for (let i = 2; i < points.length; i++) {
      for (const p of [points[0]!, points[i - 1]!, points[i]!]) positions.push(p.x, p.y, p.z);
    }
  };

  const signs = [-1, 1];
  for (const s of signs) {
    face([corner(s, -1, -1, 0), corner(s, 1, -1, 0), corner(s, 1, 1, 0), corner(s, -1, 1, 0)]);
    face([corner(-1, s, -1, 1), corner(1, s, -1, 1), corner(1, s, 1, 1), corner(-1, s, 1, 1)]);
    face([corner(-1, -1, s, 2), corner(1, -1, s, 2), corner(1, 1, s, 2), corner(-1, 1, s, 2)]);
    for (const t of signs) {
      face([corner(s, t, -1, 0), corner(s, t, 1, 0), corner(s, t, 1, 1), corner(s, t, -1, 1)]);
      face([corner(s, -1, t, 0), corner(s, 1, t, 0), corner(s, 1, t, 2), corner(s, -1, t, 2)]);
      face([corner(-1, s, t, 1), corner(1, s, t, 1), corner(1, s, t, 2), corner(-1, s, t, 2)]);
      for (const u of signs) face([corner(s, t, u, 0), corner(s, t, u, 1), corner(s, t, u, 2)]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export interface PlateOptions {
  bevel?: number;
  holes?: readonly Path[];
  /** Straight pieces per curve of the outline. */
  steps?: number;
}

/** A flat outline in x and y given thickness along z, centred, with cut edges. */
export function plate(outline: Shape | readonly (readonly [number, number])[], thickness: number, options: PlateOptions = {}): BufferGeometry {
  const shape = outline instanceof Shape ? outline : new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  shape.holes.push(...(options.holes ?? []));
  const bevel = Math.min(options.bevel ?? 0.03, thickness / 2.01);
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: options.steps ?? 10,
  });
  geometry.translate(0, 0, -(thickness - bevel * 2) / 2);
  return dropSlivers(crease(geometry));
}

/** A rod or cable through points. `bend` rounds it, otherwise it has straight runs. */
export function rod(points: readonly (readonly [number, number, number])[], radius: number, options: { sides?: number; steps?: number; bend?: boolean } = {}): BufferGeometry {
  const at = points.map((p) => new Vector3(...p));
  const { sides = 8, bend = false } = options;
  let curve;
  if (bend) {
    curve = new CatmullRomCurve3(at, false, 'centripetal');
  } else {
    curve = new CurvePath<Vector3>();
    for (let i = 1; i < at.length; i++) curve.add(new LineCurve3(at[i - 1]!, at[i]!));
  }
  return crease(new TubeGeometry(curve, options.steps ?? (at.length - 1) * (bend ? 6 : 1), radius, sides, false));
}

/** Copies of a piece around an axis. */
export function around(count: number, piece: (index: number) => BufferGeometry, axis: 'x' | 'y' | 'z' = 'y'): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const geometry = piece(i);
    if (axis === 'x') return geometry.rotateX(angle);
    if (axis === 'y') return geometry.rotateY(angle);
    return geometry.rotateZ(angle);
  });
}

/** Poles and pinched ends produce triangles with no area. They cost time and break normals. */
function dropSlivers(geometry: BufferGeometry): BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = plain.getAttribute('position');
  const normal = plain.getAttribute('normal');
  const keptPositions: number[] = [];
  const keptNormals: number[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    if (b.cross(c).lengthSq() < 1e-12) continue;
    for (let k = i; k < i + 3; k++) {
      keptPositions.push(position.getX(k), position.getY(k), position.getZ(k));
      keptNormals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', new BufferAttribute(new Float32Array(keptPositions), 3));
  result.setAttribute('normal', new BufferAttribute(new Float32Array(keptNormals), 3));
  return result;
}
