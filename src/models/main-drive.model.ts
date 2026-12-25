/**
 * How the train turns the land: the shaft that the locomotive's rollers drive, the cross shaft at its end, the second
 * wheel and the pinion on the Great Wheel. All of the gears face the player, so that every tooth is seen to bite. The case
 * of the steam organ and its pipe to the locomotive stand still like the frame, and are drawn with it.
 *
 * The origin is that of the building. Sizes and places are in parts/drive-measures.ts.
 */
import { CurvePath, LineCurve3, Path, QuadraticBezierCurve3, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { TURNS } from '../techart/gearing.ts';
import { around, block, ink, join, plate, rod, turned } from './kit.ts';
import { AXLES, DEPTHS, GEARS, GOVERNOR, LAY, ROLLERS, STEAM } from './parts/drive-measures.ts';
import { stand } from './parts/governor.ts';
import { arc } from './parts/ironwork.ts';
import { BEVEL, bevelGear, gearPlate, holes, shaft } from './parts/gears.ts';
import { bolts, horn } from './parts/machine-parts.ts';
import { ORGAN } from './parts/organ-measures.ts';
import { organCase, organNeedle } from './parts/organ.ts';
import { OPENING, TRACK } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

/** The shaft under the train. Its bevel gears stand to the right of each roller, and to the left of the corner. */
function lay(): BufferGeometry {
  const end = AXLES.cross.x - BEVEL.radius - 0.1;
  const gear = (x: number, way: 1 | -1) => bevelGear({ half: true }).map((piece) => piece.rotateY((way * Math.PI) / 2).translate(x, 0, 0));
  return join(
    shaft(end - LAY.from, LAY.radius, TURNS.lay, (x) => (x < LAY.quiet - LAY.from ? -0.5 : 0.15), 0.2).translate(LAY.from, 0, 0),
    ...ROLLERS.x.flatMap((x) => gear(x, -1)),
    ...gear(AXLES.cross.x, 1),
  );
}

/** From the corner back to the second wheel, with a small gear at its end. */
function cross(): BufferGeometry {
  const back = GOVERNOR.z - 0.3;
  const front = LAY.z + BEVEL.radius + 0.42;
  return join(
    shaft(front - back, LAY.radius, TURNS.cross).rotateY(-Math.PI / 2).translate(0, 0, back - LAY.z),
    ...bevelGear(),
    ink(gearPlate(GEARS.cross, 0.4, [], 0.03).translate(0, 0, DEPTHS.fine - LAY.z), 'vermilion', { tone: 0.1 }),
    ink(along(turned([[0.17, 0], [0.17, 0.06], [0.08, 0.14], [0, 0.14]], 16)).translate(0, 0, front - LAY.z), 'brass'),
  );
}

/**
 * Two rings on one set of spokes: behind, the thin brass teeth that match the Great Wheel's, and in front the fine ones for
 * the cross shaft. The red weight shows from afar that it turns, as on the wheels that carry the strip.
 */
function second(): BufferGeometry {
  const { second: big, fine } = GEARS;
  const front = DEPTHS.fine - DEPTHS.dogs;
  const inner = fine.root - 0.24;
  const spoke: [number, number][] = [[-0.2, 0.3], [0.2, 0.3], [0.11, inner + 0.1], [-0.11, inner + 0.1]];
  const reach = 47;
  const tips = [Math.cos((reach * Math.PI) / 180) * (inner + 0.03), Math.sin((reach * Math.PI) / 180) * (inner + 0.03)] as const;
  const deep = inner * 0.66;
  // The inner edge of the weight is part of a wider circle through both tips and that depth.
  const wide = (tips[1] ** 2 + (deep - tips[0]) ** 2) / (2 * (deep - tips[0]));
  const turn = (Math.asin(tips[1] / wide) * 180) / Math.PI;
  const weight = [...arc(0, 0, inner + 0.03, -reach, reach, 14), ...arc(deep - wide, 0, wide, turn, -turn, 10).slice(1, -1)];
  return join(
    ink(gearPlate(big, 0.3, [ringHole(big.root - 0.3)], 0.05), 'brass'),
    ink(gearPlate(fine, 0.24, [ringHole(inner)], 0.03).translate(0, 0, front), 'plum', { tone: 0.35 }),
    ink(along(turned([[fine.root - 0.16, 0.1], [fine.root - 0.02, 0.1], [fine.root - 0.02, front], [fine.root - 0.16, front], [fine.root - 0.16, 0.1]], 40)), 'plum', { tone: -0.2 }),
    ...around(5, () => plate(spoke, 0.22, { bevel: 0.05 }).translate(0, 0, front - 0.12), 'z').map((piece) => ink(piece, 'plum', { tone: ({ x, y }) => (Math.hypot(x, y) < 0.9 ? -0.35 : 0.2) })),
    ink(plate(weight, 0.16, { bevel: 0.04 }).rotateZ(Math.PI / 2 + Math.PI / 5).translate(0, 0, front + 0.02), 'vermilion', { tone: 0.1 }),
    ink(along(turned([[0.5, -0.2], [0.5, front + 0.12], [0.4, front + 0.2], [0.2, front + 0.2], [0.2, front + 0.5], [0, front + 0.5]], 28)), 'brass', { tone: 0.12 }),
  );
}

/** The fattest teeth in the works. */
function pinion(): BufferGeometry {
  const { pinion: gear } = GEARS;
  return join(
    ink(gearPlate(gear, 0.46, holes(4, 0.7, 0.17, Math.PI / 4), 0.07), 'vermilion', { tone: 0.06 }),
    ink(along(turned([[0.36, -0.3], [0.36, 0.3], [0.28, 0.4], [0.16, 0.4], [0.16, 0.7], [0, 0.7]], 24)), 'brass', { tone: 0.12 }),
  );
}

const ringHole = (radius: number) => new Path(arc(0, 0, radius, 360, 0, 48).slice(0, -1).map(([x, y]) => new Vector2(x, y)));

/** A bearing with its back at z = 0: a green ring and a brass cap. */
const bearing = (radius: number) => [
  ink(along(turned([[radius, -0.08], [radius, 0.1], [radius * 0.86, 0.16], [0, 0.16]], 22)), 'bottle', { tone: 0.2 }),
  ink(along(turned([[radius * 0.55, 0.16], [radius * 0.55, 0.22], [radius * 0.35, 0.3], [0, 0.3]], 18)), 'brass'),
];

/** A thin arm from the wall to an axle, as in a watch. */
function bridge(from: readonly [number, number], bend: readonly [number, number], to: { x: number; y: number }, z: number, radius: number): BufferGeometry[] {
  return [
    ink(horn([[from[0], from[1], z], [bend[0], bend[1], z], [to.x, to.y, z]], (t) => [0.3 - 0.14 * t, 0.12]), 'bottle', { tone: 0.15 }),
    ink(block(0.24, 1.5, 0.9, { bevel: 0.06 }).translate(from[0] - 0.05, from[1] - 0.75, z), 'bottle'),
    bolts(4, 0.42, 0.07, 0).scale(1, 1.3, 1).rotateY(-Math.PI / 2).translate(from[0] - 0.17, from[1], z),
    ...bearing(radius).map((piece) => piece.translate(to.x, to.y, z)),
  ];
}

/** Holds the shaft in front of the trestle: a ring on a short arm. */
function hanger(x: number): BufferGeometry[] {
  const edge = TRACK.z + 1.75;
  return [
    ink(block(0.2, 0.18, LAY.z - edge + 0.1, { bevel: 0.03 }).translate(x, LAY.y - 0.42, (LAY.z + edge) / 2 - 0.02), 'bottle', { tone: 0.1 }),
    ink(plate([[-0.14, -0.4], [0.14, -0.4], [0.2, 0], ...arc(0, 0, 0.21, 10, 170, 8), [-0.2, 0]], 0.18, { bevel: 0.03 }).rotateY(Math.PI / 2).translate(x, LAY.y, LAY.z), 'bottle', { tone: 0.2 }),
    ink(turned([[0.16, -0.13], [0.16, 0.13]], 14).rotateZ(Math.PI / 2).translate(x, LAY.y, LAY.z), 'brass'),
  ];
}

/** A round pipe through points, with bends, and a flange wherever two lengths of it meet. */
function steamPipe(): BufferGeometry[] {
  const { yard, over, under, down, low, z, end, radius: r } = STEAM;
  const at = { x: ORGAN.at.x, z: ORGAN.at.z };
  const way: [number, number, number][] = [
    [at.x - 2, yard.y, at.z - 0.4], [at.x - 2, yard.y, at.z + 1], [yard.x, yard.y, at.z + 1], [yard.x, yard.y, LAY.z], [yard.x, over, LAY.z],
    [down, over, LAY.z], [down, under, z], [low, under, z], [low, under - 0.52, z], [end.x, under - 0.52, z], [end.x, end.y, z],
  ];
  const flange = (x: number, y: number, depth: number, axis: 'x' | 'y' | 'z') => {
    const piece = turned([[r, -0.08], [r + 0.07, -0.08], [r + 0.07, 0.08], [r, 0.08]], 12);
    if (axis === 'x') piece.rotateZ(Math.PI / 2);
    if (axis === 'z') piece.rotateX(Math.PI / 2);
    return ink(piece.translate(x, y, depth), 'bottle', { tone: 0.35 });
  };
  return [
    ink(rounded(way, r), 'bottle', { tone: 0.2 }),
    ...[-6, 0].map((depth) => flange(yard.x, yard.y, depth, 'z')),
    ...[56, 51.4, 47.6, 42.4].map((x) => flange(x, over, LAY.z, 'x')),
    ...[38.4, 34.4, 30.4, 26.4].map((x) => flange(x, under, z, 'x')),
    ...[21.8].map((x) => flange(x, under - 0.5, z, 'x')),
    ink(turned([[r, -0.1], [r + 0.1, -0.08], [r + 0.1, 0.08], [r + 0.02, 0.12], [r + 0.02, 0.26], [0, 0.26]], 14).translate(end.x, end.y, z), 'brass'),
  ];
}

/** Straight runs with a round bend at every corner. */
function rounded(points: readonly [number, number, number][], radius: number): BufferGeometry {
  const at = points.map((point) => new Vector3(...point));
  const path = new CurvePath<Vector3>();
  let from = at[0]!;
  for (let i = 1; i < at.length - 1; i++) {
    const corner = at[i]!;
    const near = (other: Vector3) => corner.clone().lerp(other, Math.min(0.5, 0.45 / corner.distanceTo(other)));
    const [a, b] = [near(at[i - 1]!), near(at[i + 1]!)];
    if (from.distanceTo(a) > 0.02) path.add(new LineCurve3(from, a));
    path.add(new QuadraticBezierCurve3(a, corner, b));
    from = b;
  }
  path.add(new LineCurve3(from, at.at(-1)!));
  const rings: Vector3[] = [];
  for (const piece of path.curves) rings.push(...piece.getPoints(piece instanceof LineCurve3 ? 1 : 6).slice(rings.length ? 1 : 0));
  return rod(rings.map(({ x, y, z }) => [x, y, z] as const), radius, { sides: 10 });
}

function frame(): BufferGeometry {
  const wall = OPENING.right;
  const { spindle: z, x } = GOVERNOR;
  const { second: big, pinion: small, cross: { y } } = AXLES;
  return join(
    ...[27.6, 31.6, 35.6, 39.4].flatMap(hanger),
    ...steamPipe(),
    // The long shaft hangs from the pipe where nothing else is near.
    ...[45, 49.6].flatMap((at) => [
      ink(block(0.12, STEAM.over - LAY.y, 0.12, { bevel: 0.03 }).translate(at, LAY.y, LAY.z), 'bottle', { tone: 0.1 }),
      ink(turned([[0.18, -0.12], [0.18, 0.12]], 14).rotateZ(Math.PI / 2).translate(at, LAY.y, LAY.z), 'brass'),
    ]),
    // A beam from the yard, on which the governor and the back end of the cross shaft rest.
    ink(block(wall + 0.8 - (x - 0.9), 0.24, 0.3, { bevel: 0.05 }).translate((wall + 0.8 + x - 0.9) / 2, y - 0.12, z), 'bottle', { tone: 0.05 }),
    ink(block(0.4, y + 3.3, 0.44, { bevel: 0.06 }).translate(wall + 0.55, -3.4, z), 'bottle'),
    ...stand(),
    ...bridge([wall, -7.2], [55.3, -5.6], big, DEPTHS.dogs + 1.02, 0.3),
    ...bridge([wall, -9.4], [54, -9], small, DEPTHS.dogs + 0.62, 0.26),
    organCase().translate(ORGAN.at.x, ORGAN.at.y, ORGAN.at.z),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'frame', material: 'solid', castsShadow: false, geometry: frame() },
    { name: 'lay', material: 'solid', castsShadow: false, position: new Vector3(0, LAY.y, LAY.z), geometry: lay() },
    { name: 'cross', material: 'solid', castsShadow: false, position: new Vector3(AXLES.cross.x, AXLES.cross.y, LAY.z), geometry: cross() },
    { name: 'second', material: 'solid', castsShadow: false, position: new Vector3(AXLES.second.x, AXLES.second.y, DEPTHS.dogs), geometry: second() },
    { name: 'needle', material: 'solid', castsShadow: false, position: new Vector3(ORGAN.at.x + ORGAN.gauge.x, ORGAN.at.y + ORGAN.gauge.y, ORGAN.at.z + 0.17), geometry: organNeedle() },
    { name: 'pinion', material: 'solid', castsShadow: false, position: new Vector3(AXLES.pinion.x, AXLES.pinion.y, DEPTHS.dogs), geometry: pinion() },
  ],
});

export default build;
