/**
 * Weather Loft: a paper cloud, strapped down over a flour sieve, that is squeezed until it snows.
 *
 * What the silhouette says: a fat cloud, wider than the peg drum, on four thin legs that spread toward
 * the top. Two red straps keep it from floating off. They pull tight, and the brass sieve under it shakes.
 */
import { BufferAttribute, BufferGeometry, Path, Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import { TIGHT } from '../techart/animations/weather-loft.animation.ts';
import { block, crease, curve, ink, join, plate, rod, turned } from './kit.ts';
import { FITTINGS, RAIL } from './measures.ts';
import { bolts, pegDrumMount, sill } from './parts/machine-parts.ts';
import type { BuildModel } from './types.ts';

/** The flat underside of the cloud, which lies on two beams. */
const BASE = 3;
type Puff = readonly [x: number, y: number, z: number, radius: number];
/**
 * The cloud in three parts, in front of the first strap, between the two and behind the second: the middle and
 * the radius of each puff, and the z that the part draws back to as the straps tighten. The cloud is lopsided.
 * The peg drum covers its middle from in front, so the largest puffs stand to the left of the drum, and to the
 * right it falls away.
 */
const CLOUD: Readonly<Record<string, { toward: number; puffs: readonly Puff[] }>> = {
  front: { toward: 2.6, puffs: [[-0.88, 3.2, 2.42, 0.74], [0.2, 3.22, 2.46, 0.7], [0.9, 3.26, 2.36, 0.6], [1.34, 3.12, 2.2, 0.42], [-0.4, 3.14, 2.8, 0.46], [-1.34, 3.12, 2.62, 0.42]] },
  middle: { toward: 0.2, puffs: [[-0.76, 3.55, 0.7, 1.02], [0.36, 3.38, 0.84, 0.76], [-0.46, 3.38, -0.42, 0.8], [0.6, 3.26, -0.32, 0.68], [-1.32, 3.16, -0.28, 0.44]] },
  back: { toward: -2.2, puffs: [[-0.7, 3.42, -1.98, 0.94], [0.42, 3.32, -1.95, 0.8], [1.16, 3.16, -1.85, 0.6], [-0.1, 3.16, -2.8, 0.5], [-1.3, 3.16, -2.55, 0.46]] },
};
/** Where the straps go over it, half their width, and the beams on both sides that hold their ends. */
const STRAPS = [1.7, -1.2];
const STRAP = 0.15;
const BEAM = 1.75;
/** Half the sieve, as seen from above, how round its ends are, and its height. */
const SIEVE = { x: 1.36, z: 2.6, end: 1.25, brim: 2.76, bottom: 2.22 };

/** How high the cloud reaches over a spot, at rest or when the straps are tightest. */
function top(x: number, z: number, tight: boolean): number {
  const { across, tall, along } = tight ? TIGHT : { across: 1, tall: 1, along: 1 };
  return Math.max(BASE, ...Object.values(CLOUD).flatMap(({ toward, puffs }) => puffs.map(([px, py, pz, radius]) => {
    const inside = radius ** 2 - (x / across - px) ** 2 - ((z - toward) / along + toward - pz) ** 2;
    return inside > 0 ? BASE + (py - BASE + Math.sqrt(inside)) * tall : BASE;
  })));
}

/** One part of the cloud, without what is never seen: what lies inside another puff, or in the sieve. */
function cloud(part: readonly Puff[]): BufferGeometry {
  const others = Object.values(CLOUD).flatMap(({ puffs }) => puffs).filter((puff) => !part.includes(puff));
  const deep = ({ x, y, z }: Vector3, puff: Puff, by: number) => Math.hypot(x - puff[0], y - puff[1], z - puff[2]) < puff[3] - by;
  const hidden = (point: Vector3, self: Puff) =>
    part.some((puff) => puff !== self && deep(point, puff, 0.05))
    // The parts draw back from each other.
    || others.some((puff) => deep(point, puff, 0.2))
    || (point.y <= BASE && Math.abs(point.x) < 1.1 && Math.abs(point.z) < 2);
  return join(...part.map((puff) => {
    const [x, y, z, radius] = puff;
    const ball = new SphereGeometry(radius, radius > 0.65 ? 20 : 15, radius > 0.65 ? 12 : 9).toNonIndexed().translate(x, y, z);
    const at = ball.getAttribute('position');
    const kept: number[] = [];
    const corner = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < at.count; i += 3) {
      corner.forEach((point, k) => { point.fromBufferAttribute(at, i + k); point.y = Math.max(BASE, point.y); });
      if (!corner.every((point) => hidden(point, puff))) kept.push(...corner.flatMap((point) => point.toArray()));
    }
    const shell = new BufferGeometry();
    shell.setAttribute('position', new BufferAttribute(new Float32Array(kept), 3));
    return ink(crease(shell), 'paper', { tone: (point) => (point.y - 3.75) * 0.35 });
  }));
}

/**
 * A strap over the cloud. It spans from one top to the next and dips a little between them. It lies on top at
 * rest, and still does when it is tightest.
 */
function strap(z: number): BufferGeometry {
  const height = (x: number) => Math.max(...[-STRAP, 0, STRAP].flatMap((side) =>
    [top(x, z + side, false), BASE + (top(x, z + side, true) - BASE) / TIGHT.straps]));
  const hull: Vector2[] = [];
  for (let x = -BEAM; x <= BEAM + 0.01; x += BEAM / 18) {
    const next = new Vector2(x, height(x));
    const sags = (a: Vector2, b: Vector2) => (b.x - a.x) * (next.y - a.y) - (b.y - a.y) * (next.x - a.x) >= 0;
    while (hull.length > 1 && sags(hull.at(-2)!, hull.at(-1)!)) hull.pop();
    hull.push(next);
  }
  const tops = hull.filter(({ y }) => y > BASE + 0.05);
  const line = tops.flatMap((from, i) => {
    const to = tops[i + 1];
    const span = to ? to.x - from.x : 0;
    if (!to || span < 0.35) return [from];
    return [0, 0.25, 0.5, 0.75].map((t) => {
      const point = from.clone().lerp(to, t);
      point.y = Math.max(height(point.x), point.y - Math.min(0.14, span * 0.12) * 4 * t * (1 - t));
      return point;
    });
  });
  const outer = [new Vector2(-BEAM, BASE - 0.04), ...line, new Vector2(BEAM, BASE - 0.04)];
  const middle = new Vector2(0, BASE);
  const moved = (by: number) => outer.map((point) => point.clone().add(point.clone().sub(middle).setLength(by)));
  return ink(plate(new Shape([...moved(0.12), ...moved(-0.08).reverse()]), STRAP * 2, { bevel: 0.03 }).translate(0, 0, z), 'vermilion');
}

/** The sieve's outline from above, a long shape with round ends, `out` larger all round. */
function oblong<T extends Path>(into: T, out: number): T {
  const [x, end, straight] = [SIEVE.x + out, SIEVE.end + out, SIEVE.z - SIEVE.end];
  into.moveTo(-x, -straight);
  into.absellipse(0, -straight, x, end, Math.PI, Math.PI * 2, false, 0);
  into.absellipse(0, straight, x, end, 0, Math.PI, false, 0);
  return into;
}

/** A flour sieve with a grip at the front: a brass wall with a red brim, a woven bottom, and snow in it. */
function sieve(): BufferGeometry[] {
  const { x, z, end, brim, bottom } = SIEVE;
  const ring = (out: number, thick: number, low: number, high: number) =>
    plate(oblong(new Shape(), out), high - low, { bevel: 0.05, steps: 6, holes: [oblong(new Path(), out - thick)] })
      .rotateX(Math.PI / 2).translate(0, (low + high) / 2, 0);
  const wire = (width: number, depth: number, at: number, along: number) =>
    ink(block(width, 0.07, depth, { bevel: 0 }).translate(at, bottom + 0.05, along), 'brass', { tone: 0.1 });
  // The wires end inside the wall.
  const long = (at: number) => 2 * (z - end + end * Math.sqrt(0.9 - (at / x) ** 2));
  const wide = (along: number) => 2 * x * Math.sqrt(0.9 - (Math.max(0, Math.abs(along) - z + end) / end) ** 2);
  return [
    ink(ring(0, 0.14, bottom, brim - 0.02), 'brass'),
    ink(ring(0.07, 0.2, brim - 0.12, brim + 0.03), 'vermilion'),
    ink(plate(oblong(new Shape(), -0.08), 0.06, { bevel: 0, steps: 6 }).rotateX(Math.PI / 2).translate(0, bottom + 0.17, 0), 'paper', { tone: 0.2 }),
    ...[-0.84, -0.28, 0.28, 0.84].map((at) => wire(0.1, long(at), at, 0)),
    ...[-2.2, -1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65, 2.2].map((along) => wire(wide(along), 0.1, 0, along)),
    // Lugs that slide in the beams.
    ...[-1.7, 1.7].flatMap((along) => [-1, 1].map((side) => ink(block(0.46, 0.14, 0.34, { bevel: 0.03 }).translate(side * 1.5, brim - 0.08, along), 'vermilion'))),
    ink(turned([[0.09, 0], [0.09, 0.42], [0.14, 0.46], [0.16, 0.7], [0.13, 1.1], [0.17, 1.26], [0.12, 1.36], [0, 1.38]], 14).rotateX(Math.PI / 2).translate(0, brim - 0.24, z - 0.04), 'vermilion'),
  ];
}

/** Two thin legs that spread toward the top, and the bar that they carry. */
function trestle(side: 1 | -1): BufferGeometry[] {
  const foot = RAIL.foot + 0.4;
  const outer = curve([[1.02, foot], [1.12, 0.9], [1.42, 2.1], [1.9, 2.76]], 5);
  const inner = curve([[0.72, foot], [0.83, 0.95], [1.1, 2.1], [1.32, 2.55], [1.2, 2.76]], 5);
  const leg = [...outer, [1.92, BASE] as [number, number], [1, BASE] as [number, number], ...[...inner].reverse()];
  const z = side * RAIL.z;
  return [
    ...[1, -1].map((way) => ink(plate(way > 0 ? leg : leg.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.3, { bevel: 0.08 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 1.4) * 0.12 })),
    ink(block(3.86, 0.24, 0.36, { bevel: 0.07 }).translate(0, BASE - 0.24, z), 'bottle', { tone: 0.1 }),
    sill(side),
    ...[-0.87, 0.87].map((x) => bolts(3, 0.11, 0.05, 0.15).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.06, z)),
  ];
}

const build: BuildModel = () => {
  const { x, y, z } = FITTINGS['work-lamp'];
  const base = new Vector3(0, BASE, 0);
  const middle = new Vector3(0, SIEVE.brim, 0);
  return {
    class: 'machine',
    parts: [
      {
        name: 'frame',
        material: 'solid',
        geometry: join(
          ...trestle(1), ...trestle(-1),
          ...pegDrumMount(),
          ink(block(0.42, 1.42, 0.28, { bevel: 0.07 }).translate(0, BASE - 0.06, RAIL.z), 'bottle', { tone: 0.1 }),
          // The cloud lies on these, the straps end on them, and the sieve slides in them.
          ...[-BEAM, BEAM].map((at) => ink(block(0.24, 0.26, RAIL.z * 2, { bevel: 0.05 }).translate(at, BASE - 0.26, 0), 'bottle')),
          ink(rod([[BEAM, BASE - 0.1, -0.1], [1.74, 3.3, 0.06], [1.71, 3.68, 0.36], [1.66, 3.88, 0.7], [x, 3.9, z], [x, y + 0.34, z]], 0.08, { bend: true, sides: 7, steps: 18 }), 'bottle'),
        ),
      },
      ...Object.entries(CLOUD).map(([name, { toward, puffs }]) => ({
        name: `cloud-${name}`, material: 'solid', position: new Vector3(0, BASE, toward), geometry: cloud(puffs).translate(0, -BASE, -toward),
      } as const)),
      { name: 'straps', material: 'solid', position: base, geometry: join(...STRAPS.map(strap)).translate(0, -BASE, 0) },
      { name: 'sieve', material: 'solid', position: middle, geometry: join(...sieve()).translate(0, -SIEVE.brim, 0) },
    ],
  };
};

export default build;
