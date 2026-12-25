/**
 * Shaker: two woven carpet beaters that slap the back of the strip in turn until the land falls off.
 *
 * What the silhouette says: two clovers of bent cane on stout handles, leaning apart like the ears of
 * a hare, over a narrow easel that carries the peg drum. It only ever hangs, so in the works -y is up:
 * the beaters are above the strip and the drum below it.
 */
import { BufferAttribute, BufferGeometry, Curve, Euler, TubeGeometry, Vector3 } from 'three';
import { block, crease, curve, ink, join, plate, turned } from './kit.ts';
import { FITTINGS, RAIL } from './measures.ts';
import { axleCap, bolts, horn, pegDrumMount } from './parts/machine-parts.ts';
import type { BuildModel, ModelPart } from './types.ts';

/** The back of the wooden slats under the strip, which the beater lands on. */
const SLATS = -0.34;
/** The axle that both handles turn on, over the back of the strip. */
const AXLE = new Vector3(0, SLATS - 0.24, 2.2);
/** How far the beaters stand up at rest. The steeper, the less of them the frame hides from below. */
const TILT = (76 * Math.PI) / 180;
/** The middle of a head from the axle, and half its size, as the audience sees it at rest. */
const HEAD = { x: 1.16, up: 0.95, wide: 0.77, high: 0.72 };
/** From 1, three leaves that meet in the middle, to 2 and more, where they overlap in a wide knot. */
const LOOPS = 1.45;
/** Two canes run side by side. */
const CANE = { radius: 0.085, apart: 0.105 };
/** The canes lie this much closer to the slats than the handle, or its thickness would hold them off. */
const SINK = 0.07;
/** The middle of a hub on the axle, one on each side of the bracket. */
const HUB = 0.34;
/** What the mittens of felt are cut to. */
export const BEATER = { axle: AXLE, hub: HUB, tilt: TILT, sink: SINK, slats: SLATS };

/**
 * A beater is drawn as the audience sees it, x to the side and `up`, and then laid on the plane
 * that it swings in. So it looks right from the front, although it leans away from there.
 */
const laid = (x: number, up: number): [x: number, z: number] => [x, -up / Math.sin(TILT)];
/** The way the handle points, as seen from the front. */
export const LEAN = Math.atan2(HEAD.up, HEAD.x - HUB);
/** Where the canes leave the handle: a little inside the clover, where it first crosses itself. */
export const NECK = laid(HEAD.x - Math.cos(LEAN) * 0.3, HEAD.up - Math.sin(LEAN) * 0.3);

/**
 * One cane of the clover. It crosses itself three times, over and under in turn. `side` moves it
 * to one side of the line, so that two canes run next to each other. The other beater is its mirror image.
 */
class Cane extends Curve<Vector3> {
  readonly #side: number;
  readonly #mirror: number;

  constructor(side: number, mirror: number) {
    super();
    this.#side = side;
    this.#mirror = mirror;
  }

  #line(t: number): [x: number, z: number] {
    const a = t * Math.PI * 2;
    // A trefoil that reaches as far as 1, with one leaf at the far end of the handle.
    const across = (Math.sin(a) + LOOPS * Math.sin(2 * a)) / (1 + LOOPS);
    const along = (LOOPS * Math.cos(2 * a) - Math.cos(a)) / (1 + LOOPS);
    return laid(
      HEAD.x + HEAD.wide * (along * Math.cos(LEAN) - across * Math.sin(LEAN)),
      HEAD.up + HEAD.high * (along * Math.sin(LEAN) + across * Math.cos(LEAN)),
    );
  }

  override getPoint(t: number, into = new Vector3()): Vector3 {
    const [x, z] = this.#line(t);
    const [x1, z1] = this.#line(t + 1e-3);
    const shift = (this.#side * CANE.apart) / Math.hypot(x1 - x, z1 - z);
    return into.set((x + (z1 - z) * shift) * this.#mirror, 0.085 * Math.sin(t * Math.PI * 6), z - (x1 - x) * shift);
  }
}

function clover(mirror: number): BufferGeometry[] {
  return [-1, 1].map((side) => {
    const tube = new TubeGeometry(new Cane(side, mirror), 90, CANE.radius, 6, true).toNonIndexed();
    const plain = new BufferGeometry();
    plain.setAttribute('position', new BufferAttribute(tube.getAttribute('position').array as Float32Array, 3));
    return ink(crease(plain, Math.PI / 2), 'brass', { tone: ({ y }) => -y * 1.7 });
  });
}

/** The easel under the front rail: two legs that meet behind the peg drum. */
function easel(): BufferGeometry[] {
  const top = RAIL.foot + 0.4;
  const { x, y, z } = FITTINGS['work-lamp'];
  const leg = [[1.5, top], [0.42, 3.4], [0.36, 3.95]] as [number, number][];
  const under = curve([[1.02, top], [0.72, 0.9], [0.4, 2.2], [0, 2.72]], 5);
  const mirror = (half: [number, number][]) => half.map(([a, b]) => [-a, b] as [number, number]).reverse();
  return [
    ink(plate([...leg, ...mirror(leg), ...mirror([...under].reverse()), ...[...under].reverse().slice(1)], 0.38, { bevel: 0.09 }).translate(0, 0, RAIL.z), 'bottle', { tone: ({ y: height }) => (height - 1.6) * 0.1 }),
    // Half as high as the sill of the others, so that nothing hides the blow from the front.
    ink(block(3.86, 0.26, 0.7, { bevel: 0.08, taper: [0.96, 0.84] }).translate(0, SLATS - 0.1, RAIL.z), 'bottle', { tone: -0.12 }),
    ...[-1.2, 1.2].map((at) => bolts(3, 0.12, 0.05, 0.19).translate(at, 0.14, RAIL.z)),
    ink(block(0.44, 0.9, 0.28, { bevel: 0.07 }).translate(0, 3.4, RAIL.z), 'bottle', { tone: 0.1 }),
    ink(horn([[0, 3.92, RAIL.z - 0.05], [0.35, 3.94, 2.95], [1.0, 3.95, 1.98], [x - 0.1, 3.95, z + 0.18], [x, 3.88, z], [x, y + 0.3, z]], (t) => [0.13 - t * 0.04, 0.13 - t * 0.04], { flat: [0, 1, 0], sides: 10, steps: 22 }), 'bottle', { tone: 0.12 }),
  ];
}

/** The arm that reaches in over the back of the strip and carries the axle, between the two hubs. */
function bracket(): BufferGeometry[] {
  const profile = [...curve([[RAIL.z + 0.28, -0.4], [RAIL.z + 0.12, -0.78], [3.05, -0.93], [2.6, -0.93], [AXLE.z - 0.16, -0.84], [AXLE.z - 0.28, -0.58]], 4), ...curve([[AXLE.z - 0.18, -0.42], [AXLE.z + 0.2, -0.37], [2.8, -0.37], [3.1, -0.38]], 4)];
  return [
    ink(plate(profile.map(([z, y]) => [-z, y] as [number, number]), 0.32, { bevel: 0.08 }).rotateY(Math.PI / 2), 'bottle', { tone: ({ y }) => (-y - 0.6) * 0.3 }),
    ...[-1, 1].map((side) => axleCap(0.17, 1).rotateY((side * Math.PI) / 2).translate(side * (HUB + 0.16), AXLE.y, AXLE.z)),
  ];
}

/** A handle: a hub on the axle, a grip that swells toward the canes, and the ferrule that holds them. */
function handle(mirror: number): BufferGeometry {
  const [x, z] = [NECK[0] - HUB, NECK[1]];
  const long = Math.hypot(x, z);
  return join(
    ink(turned([[0, -0.16], [0.18, -0.16], [0.22, -0.12], [0.22, 0.12], [0.18, 0.16], [0, 0.16]], 20).rotateZ(Math.PI / 2), 'vermilion', { tone: -0.05 }),
    ink(turned([[0.15, 0.08], [0.16, 0.3], [0.2, long - 0.24], [0.24, long - 0.2], [0.24, long + 0.05], [0.18, long + 0.11], [0, long + 0.11]], 16).rotateX(-Math.PI / 2).rotateY(-mirror * Math.atan2(x, -z)), 'vermilion'),
  );
}

/** One beater, on its own side of the bracket. The first is on the right as it hangs. */
function beater(name: string, mirror: number): ModelPart[] {
  const hub = new Vector3(mirror * HUB, AXLE.y, AXLE.z);
  return [
    { name: `handle-${name}`, material: 'solid', position: hub, rotation: new Euler(-TILT, 0, 0), geometry: handle(mirror) },
    { name: `head-${name}`, material: 'solid', parent: `handle-${name}`, position: new Vector3(0, 0, NECK[1]), geometry: join(...clover(mirror)).translate(-mirror * HUB, SINK, -NECK[1]) },
  ];
}

const build: BuildModel = () => ({
  class: 'machine',
  // Its beaters strike the back of hanging land, so both are seen from behind the frame and a little above.
  firstLook: { turn: 15, tilt: 16, hanging: true },
  parts: [
    { name: 'frame', material: 'solid', geometry: join(...easel(), ...bracket(), ...pegDrumMount()) },
    ...beater('first', -1),
    ...beater('second', 1),
  ],
});

export default build;
