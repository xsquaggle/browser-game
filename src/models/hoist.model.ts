/**
 * Fetches what lies in the nets and brings it up to a machine: an arm with a pulley behind the machine, a rope, and a cart
 * that the rope sets down on the rail behind the nets. See parts/hoist-measures.ts.
 *
 * The origin is the middle of the pulley's right side, where the rope begins to hang. The renderer places the three parts
 * by themselves. The rope is one metre long and is stretched. The cart's own origin is on the rail, under its middle.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { bolts } from './parts/machine-parts.ts';
import { CART, HOIST_RAIL, PULLEY, UP } from './parts/hoist-measures.ts';
import { RAIL } from './measures.ts';
import type { BuildModel } from './types.ts';

/** The mast is bolted to the back of the machines' rail. */
const MAST = { z: -(RAIL.z + 0.53), foot: -3.9, half: 0.1 } as const;
/** Where that is under the pulley, for a machine that stands and for one that hangs. */
const CLAMPS = [-3.78, -0.62] as const;

function arm(): BufferGeometry {
  // The mast's own z, seen from the rope.
  const back = MAST.z - HOIST_RAIL.z;
  const x = -PULLEY;
  // Seen from the side: up the mast, and over in a bow to the pulley.
  const neck = [
    [-MAST.half, MAST.foot], [MAST.half, MAST.foot], [MAST.half, -0.5],
    ...curve([[MAST.half, -0.2], [-0.02, 0.22], [-0.42, 0.44], [-back - 0.12, 0.4]], 5),
    [-back - 0.12, 0.16],
    ...curve([[-0.5, 0.18], [-0.22, 0.02], [-MAST.half, -0.45]], 5),
  ].map(([z, y]) => [-z!, y!] as [number, number]);
  return join(
    ink(plate(neck.reverse(), 0.17, { bevel: 0.035 }).rotateY(Math.PI / 2).translate(x, 0, back), 'bottle', { tone: 0.12 }),
    ...CLAMPS.flatMap((y) => [
      ink(block(0.5, 0.3, 0.16, { bevel: 0.04 }).translate(x, y - 0.15, back + MAST.half + 0.02), 'bottle', { tone: 0.25 }),
      bolts(2, 0.17, 0.05, 0).rotateY(Math.PI).translate(x, y, back - MAST.half - 0.01),
    ]),
    // The cheeks that hold the pulley hang from the end of the bow.
    ink(plate([[-0.09, 0.3], [0.09, 0.3], [0.09, -0.08], [-0.09, -0.08]].reverse() as [number, number][], 0.05, { bevel: 0.015 }).translate(x, 0, 0.12), 'bottle', { tone: 0.2 }),
    // A pulley without spokes, so that nobody misses its turning.
    ink(turned([[0, -0.075], [PULLEY + 0.06, -0.075], [PULLEY - 0.01, -0.02], [PULLEY - 0.01, 0.02], [PULLEY + 0.06, 0.075], [0.2, 0.075], [0.18, 0.05], [0, 0.05]], 24).rotateX(Math.PI / 2).translate(x, 0, 0), 'vermilion'),
    ink(turned([[0.08, 0], [0.08, 0.12], [0.05, 0.15], [0, 0.15]], 12).rotateX(Math.PI / 2).translate(x, 0, 0.03), 'brass', { tone: 0.12 }),
    // The other end of the rope runs down to a drum on the mast.
    ink(rod([[x - PULLEY, 0, 0], [x - PULLEY + 0.12, -2.55, back - 0.3]], 0.035, { sides: 5 }), 'paper', { tone: -0.1 }),
    ink(turned([[0, -0.26], [0.19, -0.26], [0.19, -0.2], [0.12, -0.18], [0.12, 0.18], [0.19, 0.2], [0.19, 0.26], [0, 0.26]], 18).rotateZ(Math.PI / 2).translate(x, -2.65, back - MAST.half - 0.18), 'vermilion', { tone: -0.05 }),
  );
}

/** An oval tub. `at` lists radius and height, as for `turned()`, for the long half. */
function oval(at: [number, number][], sides = 28): BufferGeometry {
  const thin = CART.long - CART.wide;
  // The same distance off both axes, so that the wall is equally thick all around.
  const shape = turned(at, sides);
  const position = shape.getAttribute('position'), normal = shape.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const radius = Math.hypot(x, z);
    if (radius < 1e-3) continue;
    position.setZ(i, (z / radius) * Math.max(0, radius - thin));
    // Seen along the short way the wall faces out more.
    const n = new Vector3(normal.getX(i) * (radius - thin), normal.getY(i) * radius, normal.getZ(i) * radius).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return shape;
}

function cart(): BufferGeometry {
  const { long, floor, rim, ring } = CART;
  const foot = long - 0.12;
  const hoop = (y: number, radius: number) => ink(oval([[radius, y - 0.045], [radius + 0.035, y - 0.03], [radius + 0.035, y + 0.03], [radius, y + 0.045]]), 'brass', { tone: 0.05 });
  const wide = (y: number) => foot + ((long - 0.04 - foot) * (y - floor)) / (rim - floor);
  return join(
    ink(oval([[0.2, floor], [foot, floor], [long - 0.04, rim]]), 'vermilion', { tone: ({ y }) => -0.1 + (y - floor) * 0.4 }),
    // The rim is rolled over, and the inside is dark.
    ink(oval([[long - 0.04, rim - 0.05], [long, rim - 0.02], [long, rim + 0.03], [long - 0.05, rim + 0.05], [long - 0.1, rim + 0.02]]), 'brass', { tone: 0.12 }),
    ink(oval([[long - 0.1, rim + 0.02], [foot - 0.06, floor + 0.08], [0.2, floor + 0.08]]), 'navy'),
    hoop(floor + 0.14, wide(floor + 0.14)),
    // A headlamp, or nobody would find it in the dark. It lies in the slope of the tub, so that it clears the posts.
    ink(turned([[0.19, -0.1], [0.21, -0.03], [0.17, 0.0], [0.15, -0.02]], 20).rotateX(Math.PI / 2).translate(0, floor + 0.22, CART.wide), 'brass', { tone: 0.15 }),
    ink(turned([[0.16, -0.04], [0.11, -0.005], [0, 0.005]], 20).rotateX(Math.PI / 2).translate(0, floor + 0.22, CART.wide), 'glow'),
    // The handle, with the ring for the hook.
    ink(rod([[-long + 0.03, rim - 0.12, 0], [-long + 0.02, rim + 0.22, 0], [-0.38, ring - 0.24, 0], [0, ring - 0.1, 0], [0.38, ring - 0.24, 0], [long - 0.02, rim + 0.22, 0], [long - 0.03, rim - 0.12, 0]], 0.045, { bend: true, sides: 6, steps: 24 }), 'brass', { tone: 0.05 }),
    ...[-1, 1].map((side) => ink(turned([[0.1, 0], [0.1, 0.05], [0.05, 0.08], [0, 0.08]], 10).rotateZ((-side * Math.PI) / 2).translate(side * (long - 0.05), rim - 0.12, 0), 'brass', { tone: 0.15 })),
    ink(turned([[0.06, -0.03], [0.11, -0.03], [0.11, 0.03], [0.06, 0.03], [0.06, -0.03]], 14).rotateX(Math.PI / 2).translate(0, ring - 0.02, 0), 'brass', { tone: 0.15 }),
    // Two grooved wheels in a bogie.
    ink(block(0.86, 0.12, 0.2, { bevel: 0.03 }).translate(0, floor - 0.11, 0), 'plum', { tone: 0.1 }),
    ...[-0.29, 0.29].flatMap((x) => [
      ink(turned([[0, -0.1], [0.18, -0.1], [0.18, -0.07], [0.14, -0.05], [0.14, 0.05], [0.18, 0.07], [0.18, 0.1], [0, 0.1]], 16).rotateX(Math.PI / 2).translate(x, 0.14, 0), 'plum', { tone: 0.15 }),
      ...[1, -1].map((side) => ink(turned([[0.07, 0], [0.07, 0.03], [0.04, 0.05], [0, 0.05]], 10).rotateX((side * Math.PI) / 2).translate(x, 0.14, side * 0.1), 'brass')),
    ]),
  );
}

const rope = () => join(ink(turned([[0.035, -1], [0.035, 0]], 5), 'paper', { tone: -0.1 }));

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'arm', material: 'solid', castsShadow: false, geometry: arm() },
    { name: 'rope', material: 'solid', castsShadow: false, geometry: rope() },
    { name: 'cart', material: 'solid', castsShadow: false, position: new Vector3(0, -UP - CART.ring, 0), geometry: cart() },
  ],
});

export default build;
