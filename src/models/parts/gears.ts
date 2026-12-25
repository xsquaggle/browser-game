/** Gears and shafts of the works' drive. Where they stand is in drive-measures.ts, and what turns them in src/techart/gearing.ts. */
import { BufferAttribute, BufferGeometry, Path, Shape, Vector2 } from 'three';
import { TEETH, stripePitch } from '../../techart/gearing.ts';
import { block, crease, ink, join, plate, turned } from '../kit.ts';

type Point = [x: number, y: number];

/** A flat gear around the z axis. Sizes are in metres, and the widths are those of one tooth. */
export interface Gear {
  teeth: number;
  root: number;
  tip: number;
  /** How wide a tooth is where it leaves the wheel, and at its end. */
  foot: number;
  crown: number;
  /** Where one tooth stands, in radians from +x. */
  at: number;
}

/** The outline of a gear, against the clock. Between two teeth it follows the circle. */
export function outlineOf({ teeth, root, tip, foot, crown, at }: Gear, floor = 2): Point[] {
  const points: Point[] = [];
  const add = (radius: number, angle: number) => points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  const step = (Math.PI * 2) / teeth;
  const low = Math.asin(foot / 2 / root), high = Math.asin(crown / 2 / tip);
  for (let i = 0; i < teeth; i++) {
    const middle = at + i * step;
    add(root, middle - low);
    add(tip, middle - high);
    add(tip, middle + high);
    add(root, middle + low);
    const gap = step - low * 2;
    for (let k = 1; k <= floor; k++) add(root, middle + low + (gap * k) / (floor + 1));
  }
  return points;
}

export function shapeOf(points: readonly Point[]): Shape {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

/** Round holes on a circle, for plate(). */
export function holes(count: number, ring: number, radius: number, from = 0, steps = 20): Path[] {
  return Array.from({ length: count }, (_, i) => {
    const middle = from + (i / count) * Math.PI * 2;
    return new Path(Array.from({ length: steps }, (_, k) => {
      const angle = (-k / steps) * Math.PI * 2;
      return new Vector2(Math.cos(middle) * ring + Math.cos(angle) * radius, Math.sin(middle) * ring + Math.sin(angle) * radius);
    }));
  });
}

/** Openings between spokes, each a piece of a ring with parallel sides along the spokes. For plate(). */
export function windows(spokes: number, inner: number, outer: number, foot: number, tip: number, from = 0): Path[] {
  const step = (Math.PI * 2) / spokes;
  return Array.from({ length: spokes }, (_, i) => {
    const a = from + i * step, b = a + step;
    const [ia, ib] = [a + Math.asin(foot / inner), b - Math.asin(foot / inner)];
    const [oa, ob] = [a + Math.asin(tip / outer), b - Math.asin(tip / outer)];
    const points: Vector2[] = [];
    const add = (radius: number, angle: number) => points.push(new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
    for (let k = 0; k <= 4; k++) add(inner, ia + ((ib - ia) * k) / 4);
    for (let k = 0; k <= 8; k++) add(outer, ob + ((oa - ob) * k) / 8);
    return new Path(points.reverse());
  });
}

export const BEVEL = { teeth: TEETH.bevel, radius: 0.4, face: 0.16 } as const;

/**
 * A bevel gear that looks along +z, with the point where the two axes meet at the origin. Its partner is the same
 * gear, turned a quarter. `half` moves it on by half a tooth, which one of the two needs. A `small` one saves its bevels.
 */
export function bevelGear({ half = false, small = false } = {}): BufferGeometry[] {
  const { teeth, radius, face } = BEVEL;
  // A cone of 45 degrees, whose middle line passes through (radius, 0, -radius).
  const deep = 0.05;
  const body = turned([[0, -radius - 0.16], [radius * 0.62, -radius - 0.16], [radius - deep + 0.02, -radius - deep - 0.06], [radius - face - deep, -radius + face - deep], [0, -radius + face - deep]], small ? 14 : 24).rotateX(Math.PI / 2);
  const long = face * Math.SQRT2 * 0.98;
  const wide = ((radius * 2 * Math.PI) / teeth) * 0.46;
  const tooth = () => {
    const geometry = small ? prism(long, deep * 2.1, wide) : block(long, deep * 2.1, wide, { bevel: 0.012, taper: [1, 0.62] });
    // Narrower towards the point.
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) * (1 + (position.getX(i) / long) * 0.45));
    geometry.computeVertexNormals();
    return geometry.translate(0, -deep * 1.05, 0).rotateX(Math.PI / 2).rotateY(Math.PI / 4).translate(radius - face / 2, 0, -radius + face / 2);
  };
  const ring = Array.from({ length: teeth }, (_, i) => ink(tooth().rotateZ(((i + (half ? 0.5 : 0)) / teeth) * Math.PI * 2), 'brass', { tone: 0.1 }));
  return [ink(body, 'vermilion'), ...ring];
}

/** A tooth without bevels, and without the face that nobody sees. */
function prism(long: number, high: number, wide: number): BufferGeometry {
  const [x, z, top] = [long / 2, wide / 2, wide * 0.31];
  const quads = [
    [[-x, high, top], [x, high, top], [x, high, -top], [-x, high, -top]],
    [[-x, 0, z], [x, 0, z], [x, high, top], [-x, high, top]],
    [[x, 0, -z], [-x, 0, -z], [-x, high, -top], [x, high, -top]],
    [[x, 0, z], [x, 0, -z], [x, high, -top], [x, high, top]],
    [[-x, 0, -z], [-x, 0, z], [-x, high, top], [-x, high, -top]],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap((point) => point!))), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Sides of a shaft, and turns of its stripe that get this many steps. */
const SHAFT = { sides: 9, steps: 10 } as const;

/**
 * A shaft along +x from 0, with a stripe that winds around it. A shaft that turns `turns` times per cell carries the
 * stripe along at the speed of the strip, away from x = 0, so that the eye follows the power to whoever uses it.
 * `shade` is the tone of the stripe along the shaft, and `share` how much of the way around it covers.
 */
export function shaft(length: number, radius: number, turns: number, shade: (x: number) => number = () => 0.1, share = 0.24): BufferGeometry {
  const pitch = stripePitch(turns);
  // The stripe comes nearer to the far end while the shaft turns, so it winds against the turning.
  const sense = -Math.sign(turns);
  const { sides } = SHAFT;
  const steps = Math.max(1, Math.round((length / pitch) * SHAFT.steps));
  const body: number[] = [], line: number[] = [];
  const at = (x: number, angle: number) => [x, Math.cos(angle) * radius, Math.sin(angle) * radius];
  // The faces lie along the winding, so that the stripe has straight, clean edges.
  const edges = [0, share, ...Array.from({ length: sides - 2 }, (_, i) => share + ((1 - share) * (i + 1)) / (sides - 2)).slice(0, -1), 1];
  // The stripe is a third of a side round, and gets a corner in its middle.
  edges.splice(1, 0, share / 2);
  for (let s = 0; s < steps; s++) {
    const x0 = (length * s) / steps, x1 = (length * (s + 1)) / steps;
    for (let i = 0; i + 1 < edges.length; i++) {
      const wind = (x: number, e: number) => at(x, sense * (x / pitch) * Math.PI * 2 + e * Math.PI * 2);
      const [a, b, c, d] = [wind(x0, edges[i]!), wind(x1, edges[i]!), wind(x1, edges[i + 1]!), wind(x0, edges[i + 1]!)];
      (i < 2 ? line : body).push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  const surface = (positions: number[]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.computeVertexNormals();
    return crease(geometry, Math.PI / 2);
  };
  const end = (x: number, way: 1 | -1) => turned([[radius, 0], [radius * 0.7, 0.03], [0, 0.03]], sides).rotateZ((-way * Math.PI) / 2).translate(x, 0, 0);
  return join(ink(surface(body), 'plum', { tone: 0.15 }), ink(surface(line), 'brass', { tone: ({ x }) => shade(x) }), ink(end(length, 1), 'plum'), ink(end(0, -1), 'plum'));
}

/** A gear cut from a plate, around z = 0. */
export function gearPlate(gear: Gear, thickness: number, cut: readonly Path[] = [], bevel = 0.05): BufferGeometry {
  // Where teeth are many, the floor between two of them is as good as straight.
  return plate(shapeOf(outlineOf(gear, gear.teeth > 24 ? 0 : 2)), thickness, { bevel, holes: cut, steps: 1 });
}
