/**
 * The splicer: a sewing machine as high as a house, on a trolley. It waits in the mouth of its tunnel
 * with the needle in the air, and when the lever is pulled it rolls up and sews the end of the strip
 * to its beginning. The trolley also brings the last wheel of the loop and carries it for good.
 *
 * The origin is where the strip begins, on its surface, like the roll's.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { around, block, curve, ink, join, plate, rod, turned } from './kit.ts';
import { arc, span } from './parts/ironwork.ts';
import { bolts } from './parts/machine-parts.ts';
import { SPLICER } from './parts/splicer-measures.ts';
import type { BuildModel } from './types.ts';

const { floor, axle, gauge, needle, wheel, axles, hand } = SPLICER;
const DECK = -1.15;
/** Thickness of the machine's body, seen from its end. */
const THICK = 1.5;
const FACE = THICK / 2;
/** On the front end of the trolley, where the player can see it while the splicer waits. */
const LEVER = { x: -1.75, y: floor + wheel * 2 + 0.95 } as const;

/** One side of the trolley: a beam on two wheels, a tower for the machine and a stand for the last wheel. */
function side(at: 1 | -1): BufferGeometry[] {
  const z = at * gauge;
  const beam = floor + wheel * 2 + 0.1;
  const stand = [[-1.75, beam], ...curve([[-0.85, -5.4], [-0.62, -3.2], [-0.5, axle.y + 0.35], [0, axle.y + 0.66], [0.5, axle.y + 0.35], [0.62, -3.2], [0.85, -5.4]], 4), [1.75, beam], [1.05, beam], ...curve([[0.36, -5.6], [0, -4.4], [-0.36, -5.6]], 4), [-1.05, beam]] as [number, number][];
  const pieces = [
    ink(block(axles[1] - axles[0] + 2.2, 0.62, 0.5, { bevel: 0.1 }).translate((axles[0] + axles[1]) / 2, beam - 0.1, z), 'bottle', { tone: 0.12 }),
    ink(plate([...stand].reverse(), 0.4, { bevel: 0.08 }).translate(axle.x, 0, z), 'bottle', { tone: ({ y }) => 0.12 + (y / -floor) * 0.4 }),
    ink(turned([[0.56, 0], [0.56, 0.14], [0.46, 0.24], [0.3, 0.24], [0.26, 0.16], [0, 0.3]], 24).rotateX((at * Math.PI) / 2).translate(axle.x, axle.y, z + at * 0.18), 'brass', { tone: 0.14 }),
    // The tower: two posts that lean together, and a cross between them.
    ...[[-12, -11.55], [-8.6, -9]].map(([low, high]) => ink(rod([[low!, beam + 0.4, z], [high!, DECK + 0.1, z]], 0.24, { sides: 4 }), 'bottle', { tone: -0.05 })),
    ink(rod([[-11.9, beam + 0.6, z], [-9.0, DECK - 0.5, z]], 0.1, { sides: 4 }), 'bottle', { tone: -0.25 }),
    ink(rod([[-8.7, beam + 0.6, z], [-11.5, DECK - 0.5, z]], 0.1, { sides: 4 }), 'bottle', { tone: -0.25 }),
    // The post under the anvil.
    ink(block(0.4, -1.3 - beam, 0.4, { bevel: 0.07 }).translate(needle, beam + 0.4, z), 'bottle', { tone: -0.05 }),
  ];
  // Forks over the wheels, with a cap on each axle.
  for (const x of axles) {
    pieces.push(
      ink(plate([[-0.55, 0.3], [0.55, 0.3], [0.3, -1.35], [-0.3, -1.35]].reverse() as [number, number][], 0.14, { bevel: 0.04 }).translate(x, beam, z + at * 0.32), 'bottle', { tone: 0.12 }),
      ink(turned([[0.26, 0], [0.26, 0.1], [0.14, 0.2], [0, 0.2]], 16).rotateX((at * Math.PI) / 2).translate(x, floor + wheel, z + at * 0.38), 'brass', { tone: 0.14 }),
    );
  }
  return pieces;
}

function trolley(): BufferGeometry {
  const across = (x: number, y: number, size: number) => ink(block(size, size, gauge * 2, { bevel: 0.06 }).translate(x, y, 0), 'bottle', { tone: -0.2 });
  const beam = floor + wheel * 2;
  return join(
    ...side(1),
    ...side(-1),
    across(-11.8, beam + 0.1, 0.36),
    across(-8.6, beam + 0.1, 0.36),
    // The deck, and two rails on it along which the machine sews.
    ink(block(4, 0.5, gauge * 2 + 0.7, { bevel: 0.1 }).translate(-10.55, DECK, 0), 'bottle', { tone: 0.1 }),
    ...[-11.7, -9.4].map((x) => ink(span([x - 0.12, DECK + 0.5, -gauge], [x + 0.12, DECK + 0.68, gauge]), 'brass', { tone: 0.12 })),
    // The anvil, right under the strip.
    ink(block(1.1, 0.42, gauge * 2 + 0.5, { bevel: 0.08 }).translate(needle, -0.98, 0), 'bottle', { tone: 0.1 }),
    ink(block(0.8, 0.14, 6.2, { bevel: 0.03 }).translate(needle, -0.56, 0), 'brass', { tone: 0.12 }),
    // A quadrant for the lever.
    ink(plate([...arc(0, 0, 0.95, 20, 160, 14), ...arc(0, 0, 0.62, 160, 20, 14)] as [number, number][], 0.14, { bevel: 0.03 }).translate(LEVER.x, LEVER.y - 0.05, gauge + 0.7), 'brass', { tone: 0.12 }),
    ink(block(0.7, 0.8, 0.8, { bevel: 0.08 }).translate(LEVER.x, LEVER.y - 0.5, gauge + 0.4), 'bottle', { tone: 0.12 }),
  );
}

/** Both wheels on one axle of the trolley. */
function pair(): BufferGeometry {
  const one = () => [
    ink(turned([[wheel - 0.2, -0.16], [wheel + 0.1, -0.16], [wheel, 0.0], [wheel, 0.18], [wheel - 0.2, 0.18], [wheel - 0.2, -0.16]], 28).rotateX(Math.PI / 2), 'brass', { tone: 0.12 }),
    ...around(6, () => ink(plate([[-0.13, 0.1], [0.13, 0.1], [0.08, wheel - 0.15], [-0.08, wheel - 0.15]], 0.18, { bevel: 0.03 }), 'vermilion', { tone: 0.12 }), 'z'),
  ];
  return join(...[-gauge, gauge].flatMap((z) => one().map((g) => g.translate(0, 0, z))), ink(rod([[0, 0, -gauge], [0, 0, gauge]], 0.12, { sides: 8 }), 'bottle', { tone: -0.2 }));
}

/** The outline that says sewing machine: a heavy foot, a long arm and a head that looks down. */
const FOOT = DECK + 0.68;
const OUTLINE: [number, number][] = [
  [-8.75, FOOT], [-8.75, FOOT + 0.45],
  ...curve([[-9.15, FOOT + 0.75], [-9.4, 1.6], [-9.25, 2.9], [-8.55, 3.85], [-7.3, 4.15], [-5, 4.12], [-3.2, 4.2]], 5),
  ...curve([[-2.45, 4.1], [-2.1, 3.85], [-1.98, 3.55]], 3),
  [-0.12, 3.55],
  ...curve([[0.02, 4.1], [0.02, 5.1], [-0.35, 5.95], [-1.2, 6.25], [-2.6, 6.02], [-4.6, 5.7], [-7, 5.78], [-9, 6.2], [-10.6, 6.42], [-11.9, 5.95], [-12.35, 4.8], [-12.1, 2.6], [-12.05, 1], [-12.25, FOOT + 0.75]], 5),
  [-12.55, FOOT + 0.45], [-12.55, FOOT],
];

function body(): BufferGeometry {
  const pieces: BufferGeometry[] = [
    ink(plate(OUTLINE, THICK, { bevel: 0.24 }), 'bottle', { tone: 0.12 }),
    // The head's face plate, the disc behind the pin, and the bearing of the hand wheel.
    ink(plate([[-1.85, 3.7], [-0.25, 3.7], [-0.14, 4.6], [-0.3, 5.5], [-1.1, 5.9], [-1.75, 5.7], [-1.95, 4.6]], 0.14, { bevel: 0.05 }).translate(0, 0, FACE + 0.02), 'bottle', { tone: -0.35 }),
    ink(turned([[0.78, 0], [0.78, 0.12], [0.68, 0.2], [0, 0.2]], 28).rotateX(Math.PI / 2).translate(needle, hand.y, FACE + 0.06), 'vermilion', { tone: 0.12 }),
    ink(turned([[0.9, 0], [0.8, 0.16], [0, 0.16]], 28).rotateX(Math.PI / 2).translate(hand.x, hand.y, FACE), 'brass', { tone: 0.14 }),
    // The bar's collar under the head.
    ink(turned([[0.46, 3.36], [0.5, 3.5], [0.5, 3.6], [0, 3.6]], 20).translate(needle, 0, 0), 'brass', { tone: 0.12 }),
    ink(turned([[0, 6.0], [0.42, 6.0], [0.42, 6.32], [0.34, 6.42], [0, 6.42]], 20).translate(needle, 0, 0), 'brass', { tone: 0.12 }),
  ];
  // A gilt line inside the edge, as sewing machines have.
  const gilt = (points: [number, number][]) => ink(rod(points.map(([x, y]) => [x, y, FACE + 0.01]), 0.055, { sides: 4 }), 'brass', { tone: 0.12 });
  pieces.push(
    gilt(curve([[-2.9, 5.55], [-4.6, 5.32], [-7, 5.4], [-8.3, 5.62]], 6)),
    gilt(curve([[-11.65, 2.4], [-11.6, 1], [-11.75, 0.45], [-9.6, 0.45], [-9.85, 1.6], [-9.75, 2.6]], 5)),
    bolts(6, 0.62, 0.07, 0).translate(hand.x, hand.y, FACE + 0.16),
    ...[-12.1, -9.2].map((x) => bolts(1, 0, 0.13, 0).translate(x, FOOT + 0.25, FACE)),
  );
  // The reel. Its thread is the red of the stitches.
  const [x, top] = [-5.6, 5.72];
  pieces.push(
    ink(turned([[0.95, 0], [1.02, 0.06], [1.02, 0.2], [0.7, 0.3], [0, 0.3]], 28).translate(x, top, 0), 'brass', { tone: 0.12 }),
    ink(turned([[0.6, 1.26], [1, 1.36], [1, 1.48], [0.9, 1.56], [0.3, 1.56], [0.24, 1.72], [0, 1.72]], 28).translate(x, top, 0), 'brass', { tone: 0.12 }),
    ink(turned([[0.8, 0.28], ...Array.from({ length: 5 }, (_, i) => [[0.88, 0.34 + i * 0.19], [0.88, 0.45 + i * 0.19], [0.8, 0.5 + i * 0.19]] as [number, number][]).flat(), [0.6, 1.28]], 24).translate(x, top, 0), 'vermilion', { tone: 0.06 }),
    ink(rod(curve([[x + 0.86, top + 0.9], [-3.6, 6.62], [-2.3, 6.75], [-1.72, 6.3]], 5).map(([a, b]) => [a, b, 0.2]), 0.06, { sides: 5 }), 'vermilion', { tone: 0.1 }),
    ink(turned([[0.12, 0], [0.12, 0.75], [0.24, 0.85], [0.2, 1.02], [0, 1.05]], 12).translate(-2.3, 5.95, 0.2), 'brass', { tone: 0.12 }),
  );
  return join(...pieces);
}

/** The hand wheel faces the audience, so that one sees it turn. It carries the pin that drives the rod. */
function handWheel(): BufferGeometry {
  const radius = 1.75;
  return join(
    ink(turned([[radius - 0.3, -0.13], [radius, -0.13], [radius + 0.07, 0], [radius, 0.17], [radius - 0.3, 0.17], [radius - 0.36, 0], [radius - 0.3, -0.13]], 40).rotateX(Math.PI / 2), 'vermilion', { tone: 0.12 }),
    ...around(5, () => ink(plate(curve([[-0.22, 0.3], [-0.12, 0.8], [-0.2, radius - 0.24], [0.2, radius - 0.24], [0.12, 0.8], [0.22, 0.3]], 3).reverse(), 0.16, { bevel: 0.04 }).translate(0, 0, 0.02), 'vermilion', { tone: -0.05 }), 'z'),
    ink(turned([[0.5, -0.1], [0.5, 0.2], [0.4, 0.28], [0, 0.28]], 24).rotateX(Math.PI / 2), 'brass', { tone: 0.14 }),
  );
}

/** Couples the hand wheel to the needle, like the rod between a locomotive's wheels. */
function couplingRod(): BufferGeometry {
  const length = needle - hand.x;
  const eye = (x: number) => arc(x, 0, 0.36, x === 0 ? 60 : 240, x === 0 ? 300 : 480, 14);
  return join(
    ink(plate([...eye(0), [length / 2, -0.13], ...eye(length), [length / 2, 0.13]] as [number, number][], 0.22, { bevel: 0.05 }), 'vermilion', { tone: 0.12 }),
    ...[0, length].map((x) => ink(turned([[0.22, 0], [0.22, 0.2], [0.14, 0.28], [0, 0.28]], 16).rotateX(Math.PI / 2).translate(x, 0, 0.08), 'brass', { tone: 0.14 })),
  );
}

/** The bar in the head, with the needle and the foot that holds the strip down. Drawn at its lowest. */
function bar(): BufferGeometry {
  return join(
    ink(turned([[0.26, 1.75], [0.26, 4.15], [0.16, 4.3], [0, 4.3]], 16), 'vermilion', { tone: 0.12 }),
    ink(turned([[0.2, 1.35], [0.4, 1.5], [0.4, 1.95], [0.26, 2.05]], 18), 'brass', { tone: 0.12 }),
    ink(turned([[0, -0.45], [0.09, -0.25], [0.22, 0.4], [0.32, 1.4], [0, 1.4]], 14), 'brass', { tone: 0.2 }),
    // The thread through the eye.
    ink(rod(curve([[0.36, 1.7], [0.52, 1.0], [0.2, 0.35], [-0.08, 0.15]], 5).map(([x, y]) => [x, y, 0.2]), 0.05, { sides: 5 }), 'vermilion', { tone: 0.1 }),
  );
}

function lever(): BufferGeometry {
  return join(
    ink(plate([[-0.17, -0.2], [0.17, -0.2], [0.1, 2.5], [-0.1, 2.5]], 0.18, { bevel: 0.04 }), 'vermilion', { tone: 0.12 }),
    ink(turned([[0, 2.35], [0.17, 2.42], [0.13, 2.6], ...arc(0, 2.98, 0.36, -62, 90, 10)] as [number, number][], 22), 'brass', { tone: 0.12 }),
    ink(turned([[0.26, 0], [0.26, 0.14], [0.14, 0.22], [0, 0.22]], 16).rotateX(Math.PI / 2), 'brass', { tone: 0.14 }),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { follow: 'trolley' },
  parts: [
    { name: 'trolley', material: 'solid', castsShadow: false, geometry: trolley() },
    ...axles.map((x, i) => ({ name: `axle-${i + 1}`, material: 'solid' as const, castsShadow: false, parent: 'trolley', position: new Vector3(x, floor + wheel, 0), geometry: pair() })),
    { name: 'body', material: 'solid', parent: 'trolley', geometry: body() },
    { name: 'hand-wheel', material: 'solid', parent: 'body', position: new Vector3(hand.x, hand.y, FACE + 0.32), geometry: handWheel() },
    { name: 'rod', material: 'solid', parent: 'body', position: new Vector3(hand.x, hand.y, FACE + 0.62), geometry: couplingRod() },
    { name: 'needle', material: 'solid', parent: 'body', position: new Vector3(needle, 0, 0), geometry: bar() },
    { name: 'lever', material: 'solid', parent: 'trolley', position: new Vector3(LEVER.x, LEVER.y, gauge + 0.92), geometry: lever() },
  ],
});

export default build;
