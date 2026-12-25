/**
 * The roll of blank ground: the whole country, not made yet. It rests on the strip by its own
 * weight, so its axle sinks in the slots of the stand as it thins, past a brass scale with a red
 * mark at a quarter. There the pointer trips a rod that lets the hammer go at the bell on top.
 * The stand is on a lift, which takes it down two storeys when the Undercroft opens.
 *
 * The origin is where the strip starts, on its surface. The roll touches down 3.7 m before that.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { RAIL, STRIP_THICKNESS, STRIP_WIDTH } from './measures.ts';
import { bolts } from './parts/machine-parts.ts';
import { arc, archway, pathOf, sheet, slab, surface } from './parts/ironwork.ts';
import { HAMMER_SET, ROLL, rollRadius } from './parts/roll-measures.ts';
import { LEVEL, SHED } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const { full, at } = ROLL;
const HALF = STRIP_WIDTH / 2 - 0.05;
const STAND_Z = 3.62;
const TURNS = 7;
const STAND_TOP = full + 0.95;
/** The bell hangs from `y`, over the front half of the stand. The hammer turns on a pin beside it. */
const BELL = { y: STAND_TOP + 2, z: STAND_Z + 0.1, tall: 1.12, mouth: 0.6 } as const;
const HAMMER = { x: 0.96, y: BELL.y - 0.3 } as const;
/** Its column stands on the yard, which sinks faster than the roll does, so this is as much as ever shows. */
const LIFT = { foot: SHED.cellar - LEVEL.floor - 0.4 } as const;

/** Paper wound up tight. The line of the winding runs inwards as it turns, so the turning shows. */
function paper(): BufferGeometry {
  const pieces = [ink(turned([[full - 0.05, -HALF], [full, -HALF + 0.05], [full, HALF - 0.05], [full - 0.05, HALF]], 72).rotateX(Math.PI / 2), 'paper')];
  const hole = 0.5;
  for (const side of [1, -1]) {
    const face = surface(72, 1, (u, v) => {
      const angle = u * Math.PI * 2 * side;
      const radius = hole + (full - 0.05 - hole) * (1 - v);
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, side * HALF];
    });
    pieces.push(ink(face, 'paper', { tone: side * 0.02 }));
    const line = surface(TURNS * 40, 1, (u, v) => {
      const angle = u * TURNS * Math.PI * 2;
      const radius = full - 0.02 - u * (full - 1.25) - (side > 0 ? v : 1 - v) * 0.06;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, side * (HALF + 0.015)];
    });
    pieces.push(ink(line, 'lilac', { tone: -0.35 }));
  }
  return join(...pieces);
}

/** The core on which it was wound: all that is left in the end. */
function spindle(): BufferGeometry {
  const pieces = [ink(turned([[ROLL.core - 0.08, -HALF + 0.02], [ROLL.core - 0.08, HALF - 0.02]], 32).rotateX(Math.PI / 2), 'timber')];
  for (const side of [1, -1]) {
    const turn = (g: BufferGeometry) => g.rotateX((side * Math.PI) / 2).translate(0, 0, side * HALF);
    pieces.push(
      ink(turn(turned([[0.92, 0], [0.92, 0.1], [0.84, 0.16], [0.7, 0.16], [0.66, 0.08], [0.4, 0.08], [0.34, 0.22], [0, 0.22]], 32)), 'vermilion'),
      ink(turn(turned([[0.2, 0], [0.2, 0.9]], 14)), 'brass'),
    );
    for (let i = 0; i < 5; i++) pieces.push(ink(plate([[-0.09, 0.3], [0.09, 0.3], [0.12, 0.72], [-0.12, 0.72]], 0.1, { bevel: 0.02 }).rotateZ((i / 5) * Math.PI * 2).translate(0, 0, side * (HALF + 0.12)), 'brass'));
  }
  return join(...pieces);
}

/** Sliding blocks that hold the axle in the slots, with the pointer of the scale. */
function bearings(): BufferGeometry {
  return join(
    ...([1, -1] as const).flatMap((side) => [
      ink(block(0.74, 0.8, 0.5, { bevel: 0.08 }).translate(0, -0.4, side * STAND_Z), 'vermilion'),
      ink(turned([[0.34, 0], [0.34, 0.1], [0.2, 0.2], [0.14, 0.2], [0.1, 0.28], [0, 0.28]], 20).rotateX((side * Math.PI) / 2).translate(0, 0, side * (STAND_Z + 0.25)), 'brass'),
    ]),
    ink(plate([[0.3, 0.13], [0.62, 0.13], [0.98, 0], [0.62, -0.13], [0.3, -0.13]].reverse() as [number, number][], 0.1, { bevel: 0.025 }).translate(0, 0, STAND_Z + 0.27), 'vermilion', { tone: 0.15 }),
  );
}

function stand(): BufferGeometry {
  const top = STAND_TOP;
  const foot = RAIL.foot + 0.3;
  const right = curve([[2.35, foot], [1.62, 1.4], [1.36, 3], [1.26, top - 0.6], [0.86, top], [0, top + 0.12]], 5);
  const outline = [...right, ...right.map(([x, y]) => [-x, y] as [number, number]).reverse().slice(1)];
  const slot = [[-0.42, 0.45], [0.42, 0.45], [0.42, full + 0.4], [-0.42, full + 0.4]] as const;
  const pieces: BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const z = side * STAND_Z;
    pieces.push(
      ink(plate(outline, 0.38, { bevel: 0.08, holes: [pathOf([...slot].reverse())] }).translate(0, 0, z), 'bottle', { tone: ({ y }) => -0.15 + y * 0.09 }),
      ink(block(5.6, 0.4, 0.9, { bevel: 0.08, taper: [0.94, 0.8] }).translate(0, RAIL.foot, z), 'bottle', { tone: 0.1 }),
      ...[-1.7, 1.7].map((x) => bolts(3, 0.15, 0.06, 0.19).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.12, z)),
    );
  }
  // The scale: a mark for every quarter, and a large red one where the bell rings.
  const plateX = 0.84;
  pieces.push(ink(block(0.34, full - ROLL.core + 0.5, 0.08, { bevel: 0.02 }).translate(plateX, ROLL.core - 0.25, STAND_Z + 0.2), 'brass'));
  for (let i = 0; i <= 8; i++) {
    const y = rollRadius(i / 8);
    const quarter = i === 2;
    pieces.push(ink(slab(i % 2 === 0 ? 0.3 : 0.18, quarter ? 0.13 : 0.05, 0.05).translate(plateX + (i % 2 === 0 ? 0 : 0.05), y - (quarter ? 0.065 : 0.025), STAND_Z + 0.26), quarter ? 'vermilion' : 'plum'));
  }
  // A cross beam over the top ties both sides together.
  pieces.push(ink(block(0.5, 0.5, STAND_Z * 2, { bevel: 0.08 }).translate(0, top - 0.55, 0), 'bottle', { tone: 0.05 }));
  return join(...pieces, ...belfry());
}

function belfry(): BufferGeometry[] {
  const { y, z } = BELL;
  const foot = STAND_TOP - 0.1;
  const trip = rollRadius(0.25);
  const rodX = 1.13;
  const face = STAND_Z + 0.24;
  return [
    ink(block(3, 0.3, 0.8, { bevel: 0.07, taper: [0.92, 0.9] }).translate(0, foot, z), 'bottle', { tone: 0.12 }),
    ink(plate([...archway(2.74, foot + 0.28, y + 0.42), ...archway(2.24, foot + 0.28, y + 0.14).reverse()], 0.42, { bevel: 0.06 }).translate(0, 0, z), 'bottle', { tone: 0.1 }),
    ink(turned([[0.2, 0], [0.2, 0.07], [0.09, 0.13], [0.16, 0.26], [0.16, 0.34], [0, 0.46]], 16).translate(0, y + 0.38, z), 'brass', { tone: 0.12 }),
    ink(turned([[0.11, -0.2], [0.11, 0.34], [0, 0.34]], 14).rotateX(Math.PI / 2).translate(HAMMER.x, HAMMER.y, z), 'brass', { tone: 0.1 }),
    // The rod from the red mark up to the hammer.
    ink(rod([[rodX, trip, face], [rodX, foot - 0.12, face], [1.27, foot + 0.3, z + 0.3], [1.27, HAMMER.y - 0.12, z + 0.3], [HAMMER.x + 0.1, HAMMER.y, z + 0.3]], 0.045, { sides: 6 }), 'brass'),
    ...[2.7, 3.5].map((at) => ink(block(0.22, 0.14, 0.16, { bevel: 0.03 }).translate(rodX, at, face - 0.02), 'bottle', { tone: 0.25 })),
    ink(plate([[-0.14, 0], [0.09, -0.11], [0.09, 0.11]], 0.12, { bevel: 0.02 }).translate(rodX, trip, face), 'vermilion', { tone: 0.12 }),
  ];
}

function bell(): BufferGeometry {
  const { tall, mouth } = BELL;
  const lip = -0.14 - tall;
  const at = (radius: number, up: number): [number, number] => [radius * mouth, lip + up * tall];
  const outside = [
    at(0.86, 0), at(0.97, 0.012), at(1, 0.055), at(0.955, 0.105),
    ...curve([at(0.945, 0.11), at(0.72, 0.25), at(0.58, 0.48), at(0.53, 0.7)], 4),
    at(0.58, 0.72), at(0.58, 0.77), at(0.52, 0.79),
    ...curve([at(0.52, 0.8), at(0.46, 0.92), at(0.28, 0.985), at(0, 1)], 3),
  ];
  // From the top down, so that it faces inwards.
  const inside = [at(0, 0.88), at(0.4, 0.78), at(0.48, 0.5), at(0.68, 0.18), at(0.86, 0)];
  return join(
    ink(turned(outside, 36), 'brass', { tone: ({ y }) => ((y - lip) / tall - 0.35) * 0.3 }),
    ink(turned(inside, 36), 'plum'),
    ink(turned([[0.13, -0.18], [0.13, -0.08], [0.07, -0.04], [0.07, 0.16], [0, 0.16]], 14), 'brass', { tone: -0.1 }),
  );
}

/** At rest it stands off by `SET` in the roll's animation, and then its ball touches the bell's lip. */
function hammer(): BufferGeometry {
  const ball = 0.16;
  const x = BELL.mouth + ball - HAMMER.x;
  const y = BELL.y - 0.14 - BELL.tall * 0.93 - HAMMER.y;
  return join(
    ink(turned([[0.14, -0.13], [0.14, 0.13]], 16).rotateX(Math.PI / 2), 'vermilion'),
    ink(rod([[0, 0, 0], [x, y, 0]], 0.055, { sides: 8 }), 'vermilion'),
    ink(turned(arc(0, 0, ball, -90, 90, 10), 20).translate(x, y, 0), 'vermilion', { tone: 0.14 }),
  ).rotateZ(HAMMER_SET);
}

/** A ledge that brings the paper from under the roll to where the strip begins. */
function table(): BufferGeometry {
  const length = -at + 0.06;
  const y = RAIL.foot;
  return join(
    ink(block(length + 0.3, STRIP_THICKNESS, STRIP_WIDTH, { bevel: 0.015 }).translate(length / 2 - 0.15, -STRIP_THICKNESS, 0), 'paper'),
    // It laps over the first slats, which start underneath.
    ink(sheet([[0, -STRIP_WIDTH / 2], [length + 0.6, -STRIP_WIDTH / 2], [length + 0.6, STRIP_WIDTH / 2], [0, STRIP_WIDTH / 2]]).rotateX(-Math.PI / 2).translate(0, 0.03, 0), 'paper'),
    ink(block(length, 0.24, STRIP_WIDTH + 0.3, { bevel: 0.06 }).translate(length / 2 - 0.2, -STRIP_THICKNESS - 0.24, 0), 'bottle', { tone: 0.1 }),
    // The lift: a platform on one great column.
    ink(block(6.9, 0.44, 8.7, { bevel: 0.1 }).translate(-0.15, y - 0.44, 0), 'bottle', { tone: 0 }),
    ink(block(6.4, 0.5, 7.9, { bevel: 0.16, taper: 1.05 }).translate(-0.15, y - 0.94, 0), 'bottle', { tone: -0.25 }),
    ink(turned([[1, LIFT.foot], [1, y - 2.1], [1.7, y - 1.6], [1.7, y - 0.94], [0, y - 0.94]], 8).rotateY(Math.PI / 8), 'bottle', { tone: -0.25 }),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'stand', material: 'solid', position: new Vector3(at, 0, 0), geometry: join(stand(), table()) },
    { name: 'bearings', material: 'solid', position: new Vector3(at, 0, 0), geometry: bearings() },
    { name: 'paper', material: 'solid', position: new Vector3(at, 0, 0), geometry: paper() },
    { name: 'spindle', material: 'solid', position: new Vector3(at, 0, 0), geometry: spindle() },
    { name: 'bell', material: 'solid', castsShadow: false, position: new Vector3(at, BELL.y, BELL.z), geometry: bell() },
    { name: 'hammer', material: 'solid', castsShadow: false, position: new Vector3(at + HAMMER.x, HAMMER.y, BELL.z), geometry: hammer() },
  ],
});

export default build;
