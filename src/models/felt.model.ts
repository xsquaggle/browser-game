/**
 * Felt, a fitting for the Shaker: a woollen mitten over each beater, laced at the handle.
 *
 * What the silhouette says: the two pretzels of cane have become a pair of mittens that stand upright, with small
 * thumbs towards each other. They land without a rattle, and the ground stays where it is.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Euler, ShapeUtils, Vector2, Vector3 } from 'three';
import { FELT } from '../techart/animations/felt.animation.ts';
import { ink, join } from './kit.ts';
import { brassNut } from './parts/fitting-parts.ts';
import { loft, oval } from './parts/loft.ts';
import { BEATER } from './shaker.model.ts';
import type { BuildModel, ModelPart } from './types.ts';

type Point = readonly [x: number, y: number, z: number];

/**
 * The right one as the audience sees it at rest: to the right of the middle of the bay, and up from the axle. The palm
 * is higher than wide, with one round top. The thumb is a third as wide, and ends at half its height.
 */
const OUTLINE = [
  // The wrist, and up the outside of the thumb.
  [0.92, 0.4], [0.62, 0.43], [0.34, 0.57], [0.14, 0.82], [0.07, 1.04],
  [0.1, 1.18], [0.21, 1.25], [0.33, 1.21], [0.43, 1.07],
  // The notch.
  [0.56, 0.92], [0.69, 0.88], [0.79, 1.02],
  // The palm.
  [0.81, 1.25], [0.84, 1.53], [0.94, 1.76], [1.13, 1.89], [1.36, 1.89], [1.56, 1.77], [1.68, 1.55], [1.72, 1.24],
  [1.67, 0.92], [1.53, 0.67], [1.34, 0.5], [1.14, 0.42],
] as const;
const POINTS = 37;
/** The edge is round as far in as this. The thumb is this much thinner than the palm. */
const ROUND = { thumb: 0.11, palm: 0.3, fullFrom: 1 };
const THIN = 0.72;
/** The cuff from its open end: how far from the axle, how wide and how thick. The cord is tied around it. */
const CUFF = [[0.27, 0.36, 0.26], [0.85, 0.41, 0.28]] as const;
const CORD = [[0.35, 0.37, 0.26], [0.45, 0.45, 0.33], [0.55, 0.38, 0.27]] as const;
const BUTTON = { along: 0.45, out: 0.3 };

/** From the way it is seen to the plane in which the beater swings, with -z along the handle. */
function laid([right, up]: readonly [number, number], y: number): Point {
  const [x, z] = [right - BEATER.hub, up / Math.sin(BEATER.tilt)];
  const [sin, cos] = [Math.sin(FELT.aside), Math.cos(FELT.aside)];
  return [x * cos - z * sin, y, -(x * sin + z * cos)];
}

/**
 * The palm and the thumb: an outline, a rounded edge on both sides of it, and flat in the middle. The edge faces outwards
 * and the middle straight up, so that the light rolls over the edge and lies even on the rest.
 */
function hand(): BufferGeometry {
  const line = new CatmullRomCurve3(OUTLINE.map(([x, y]) => new Vector3(x, y, 0)), true);
  const outer = Array.from({ length: POINTS }, (_, i) => line.getPoint(i / POINTS));
  // The outline runs clockwise, so the outside is to the left.
  const out = outer.map((_, i) => line.getTangent(i / POINTS)).map(({ x, y }) => new Vector2(-y, x));
  // 0 on the thumb and 1 on the palm.
  const palm = (x: number) => Math.min(1, Math.max(0, (x - 0.5) / 0.4));
  // Less round at the wrist, where the wool has to cover the end of the handle.
  const round = ({ x, y }: Vector3) => (ROUND.thumb + (ROUND.palm - ROUND.thumb) * palm(x)) * Math.min(1, y / ROUND.fullFrom);
  const inner = outer.map((point, i) => new Vector2(point.x, point.y).addScaledVector(out[i]!, -round(point)));

  const [corners, normals]: [number[], number[]] = [[], []];
  const middle = laid([BEATER.hub, 0], 0);
  const add = (side: 1 | -1, i: number, onEdge: boolean) => {
    const { x, y } = (onEdge ? outer : inner)[i]!;
    corners.push(...laid([x, y], onEdge ? 0 : side * FELT.thick * (THIN + (1 - THIN) * palm(x))));
    normals.push(...(onEdge ? laid([out[i]!.x + BEATER.hub, out[i]!.y], 0).map((value, axis) => value - middle[axis]!) : [0, side, 0]));
  };
  const flat = ShapeUtils.triangulateShape(inner, []) as [number, number, number][];
  for (const side of [1, -1] as const) {
    const face = (...points: [number, boolean][]) => (side > 0 ? points : points.reverse()).forEach(([i, onEdge]) => add(side, i, onEdge));
    for (let i = 0; i < POINTS; i++) {
      const next = (i + 1) % POINTS;
      face([i, true], [next, false], [next, true]);
      face([i, true], [i, false], [next, false]);
    }
    for (const [i, j, k] of flat) face([i, false], [j, false], [k, false]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  return geometry;
}

/** One mitten along -z, with y = 0 in the middle of the wool. Turned over it is the one for the other hand, so both its sides are finished. */
function mitten(): BufferGeometry {
  const tube = (stations: readonly (readonly [number, number, number])[]) =>
    loft(stations.map(([along, wide, thick]) => oval(along, wide, thick, 8)), { caps: false, fold: 50 }).rotateX(-Math.PI / 2);
  return join(ink(hand(), 'paper', { tone: 0 }), ink(tube(CUFF), 'paper'), ink(tube(CORD), 'vermilion'));
}

const build: BuildModel = () => {
  const wool = mitten();
  const { hub, axle, tilt } = BEATER;
  return {
    class: 'fitting',
    firstLook: { turn: 45, tilt: 6, hanging: true },
    parts: ([['first', -1], ['second', 1]] as const).flatMap(([name, side], i): ModelPart[] => [
      // In the shade of the strip above, like the whole Shaker.
      { name: `mitten-${name}`, material: 'solid', castsShadow: false, position: new Vector3(side * hub, axle.y, axle.z), rotation: new Euler(-tilt, -side * FELT.aside, side < 0 ? Math.PI : 0), geometry: wool },
      // The nut is the button of the cuff.
      { name: `nut-${i}`, material: 'solid', castsShadow: false, parent: `mitten-${name}`, position: new Vector3(0, -side * BUTTON.out, -BUTTON.along), rotation: new Euler(side > 0 ? Math.PI : 0, 0, 0), geometry: brassNut() },
    ]),
  };
};

export default build;
