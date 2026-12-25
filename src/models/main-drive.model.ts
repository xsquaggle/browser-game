/**
 * How the train turns the land: the shaft that the locomotive's rollers drive, the cross shaft at its end, the second
 * wheel and the pinion on the Great Wheel. All of the gears face the player, so that every tooth is seen to bite.
 *
 * The origin is that of the building. Sizes and places are in parts/drive-measures.ts.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { TURNS } from '../techart/gearing.ts';
import { around, block, ink, join, plate, turned } from './kit.ts';
import { AXLES, DEPTHS, GEARS, GOVERNOR, LAY, ROLLERS } from './parts/drive-measures.ts';
import { BEVELS } from './parts/governor.ts';
import { arc } from './parts/ironwork.ts';
import { BEVEL, bevelGear, gearPlate, holes, shaft, shapeOf, windows } from './parts/gears.ts';
import { bolts, horn } from './parts/machine-parts.ts';
import { OPENING, TRACK } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const along = (geometry: BufferGeometry) => geometry.rotateX(Math.PI / 2);

/** The shaft under the train. Its bevel gears stand to the right of each roller, and to the left of the corner. */
function lay(): BufferGeometry {
  const end = AXLES.cross.x - BEVEL.radius - 0.1;
  const gear = (x: number, way: 1 | -1, scale = 1) => bevelGear(true).map((piece) => piece.scale(scale, scale, scale).rotateY((way * Math.PI) / 2).translate(x, 0, 0));
  return join(
    shaft(end - LAY.from, LAY.radius, TURNS.lay).translate(LAY.from, 0, 0),
    ...ROLLERS.x.flatMap((x) => gear(x, -1)),
    ...gear(GOVERNOR.x, 1, BEVELS),
    ...gear(AXLES.cross.x, 1),
  );
}

/** From the corner back to the second wheel, with a small gear at its end. */
function cross(): BufferGeometry {
  const back = DEPTHS.fine - 0.2;
  const front = LAY.z + BEVEL.radius + 0.42;
  return join(
    shaft(front - back, LAY.radius, TURNS.cross).rotateY(-Math.PI / 2).translate(0, 0, back - LAY.z),
    ...bevelGear(),
    ink(gearPlate(GEARS.cross, 0.4, [], 0.03).translate(0, 0, DEPTHS.fine - LAY.z), 'vermilion', { tone: 0.1 }),
    ink(along(turned([[0.17, 0], [0.17, 0.06], [0.08, 0.14], [0, 0.14]], 16)).translate(0, 0, front - LAY.z), 'brass'),
  );
}

/** Behind, the thin brass teeth that match the Great Wheel's. In front of them the fine ones for the cross shaft. */
function second(): BufferGeometry {
  const { second: big, fine } = GEARS;
  const rim = big.root - 0.34;
  return join(
    ink(gearPlate(big, 0.3, [...windows(8, 0.55, rim, 0.16, 0.11)], 0.05), 'brass'),
    ink(gearPlate({ ...fine }, 0.22, [...windows(4, 0.42, fine.root - 0.3, 0.2, 0.16, Math.PI / 4)], 0.03).translate(0, 0, DEPTHS.fine - DEPTHS.dogs), 'plum', { tone: 0.2 }),
    ink(plate(shapeOf([...arc(0, 0, fine.root - 0.28, -36, 36, 10), ...arc(0.62, 0, 1.02, 40, -40, 8)].map(([x, y]) => [x, y] as [number, number])), 0.16, { bevel: 0.04 }).translate(0, 0, DEPTHS.fine - DEPTHS.dogs + 0.1), 'vermilion', { tone: 0.1 }),
    ink(along(turned([[0.5, -0.2], [0.5, 0.5], [0.42, 0.62], [0.2, 0.62], [0.2, 1], [0, 1]], 28)), 'brass', { tone: 0.12 }),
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

function frame(): BufferGeometry {
  const { x } = GOVERNOR;
  const wall = OPENING.right;
  const beam = LAY.y + 0.52;
  return join(
    ...[26.4, 30.4, 34.4, 38.4].flatMap(hanger),
    // From the end of the trestle to the wall, over the shaft.
    ink(block(wall + 0.9 - 39.6, 0.15, 0.24, { bevel: 0.04 }).translate((wall + 0.9 + 39.6) / 2, beam, LAY.z), 'bottle', { tone: 0.15 }),
    ink(block(0.3, 0.5, LAY.z - 6.8, { bevel: 0.05 }).translate(39.9, beam - 0.5, (LAY.z + 6.8) / 2), 'bottle'),
    ...[44.4].flatMap((at) => [
      ink(block(0.14, 0.5, 0.14, { bevel: 0.03 }).translate(at, LAY.y, LAY.z), 'bottle', { tone: 0.1 }),
      ink(turned([[0.18, -0.12], [0.18, 0.12]], 14).rotateZ(Math.PI / 2).translate(at, LAY.y, LAY.z), 'brass'),
    ]),
    // The post on the yard, and the two guides between which the governor stands.
    ink(block(0.36, 1.6, 0.5, { bevel: 0.07 }).translate(wall + 0.6, -3.4, LAY.z), 'bottle'),
    ...[-0.62, 0.62].map((side) => ink(block(0.13, 3, 0.2, { bevel: 0.03 }).translate(x + side, beam, LAY.z), 'bottle', { tone: 0.1 })),
    ink(block(1.5, 0.16, 0.26, { bevel: 0.04 }).translate(x, beam + 3, LAY.z), 'bottle', { tone: 0.2 }),
    ...bridge([wall, -7.6], [55.4, -5.9], AXLES.second, DEPTHS.dogs + 0.86, 0.3),
    ...bridge([wall, -9.8], [54.2, -9.5], AXLES.pinion, DEPTHS.dogs + 0.62, 0.26),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'frame', material: 'solid', castsShadow: false, geometry: frame() },
    { name: 'lay', material: 'solid', castsShadow: false, position: new Vector3(0, LAY.y, LAY.z), geometry: lay() },
    { name: 'cross', material: 'solid', castsShadow: false, position: new Vector3(AXLES.cross.x, AXLES.cross.y, LAY.z), geometry: cross() },
    { name: 'second', material: 'solid', castsShadow: false, position: new Vector3(AXLES.second.x, AXLES.second.y, DEPTHS.dogs), geometry: second() },
    { name: 'pinion', material: 'solid', castsShadow: false, position: new Vector3(AXLES.pinion.x, AXLES.pinion.y, DEPTHS.dogs), geometry: pinion() },
  ],
});

export default build;
