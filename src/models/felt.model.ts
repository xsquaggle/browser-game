/**
 * Felt, a fitting for the Shaker: a woollen mitten over each beater, laced at the handle.
 *
 * What the silhouette says: the two pretzels of cane have become soft paws, three fat curls each. They land without
 * a rattle, and the ground stays where it is.
 */
import { Euler, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FELT } from '../techart/animations/felt.animation.ts';
import { ink, join } from './kit.ts';
import { brassNut } from './parts/fitting-parts.ts';
import { loft, oval } from './parts/loft.ts';
import { BEATER } from './shaker.model.ts';
import type { BuildModel, ModelPart } from './types.ts';

/** From the axle to the middle of the clover, and the three curls around that. They cover the canes everywhere. */
const MIDDLE = 1.277;
const CURL = { from: 0.48, radius: 0.54 };
const POINTS = 24;
/** The curls from their edge to the middle: the share of the way out, and how thick there and in the notch between two. */
const FACE = [[1, 0, 0], [0.86, 0.62, 0.5], [0.52, 1, 0.74], [0, 0.8, 0.8]] as const;
const BACK = [[0, 0.95, 0.95], [0.8, 0.82, 0.72], [1, 0, 0]] as const;
/** The cuff from its open end: how far from the axle, and its radius. */
const CUFF = [[0.34, 0.36], [0.52, 0.28]] as const;
const CORD = [[0.49, 0.29], [0.53, 0.36], [0.62, 0.36], [0.66, 0.29]] as const;
const BUTTON = { along: 0.575, out: 0.33 };

/** How far the edge of the curls is from the middle. The first of them points away from the handle. */
function edge(angle: number): number {
  const third = (Math.PI * 2) / 3;
  const off = angle - Math.round(angle / third) * third;
  return CURL.from * Math.cos(off) + Math.sqrt(CURL.radius ** 2 - (CURL.from * Math.sin(off)) ** 2);
}

/** One mitten along -z, with y = 0 in the middle of the wool. The player looks at its underside. */
function mitten(): BufferGeometry {
  const ring = (side: 1 | -1) => ([share, onCurl, inNotch]: readonly [number, number, number]) =>
    Array.from({ length: POINTS }, (_, i) => {
      const angle = (i / POINTS) * Math.PI * 2;
      const notch = (1 - Math.cos(angle * 3)) / 2;
      const out = edge(angle) * share;
      return [Math.sin(angle) * out, side * FELT.thick * (onCurl + (inNotch - onCurl) * notch), -MIDDLE - Math.cos(angle) * out] as const;
    });
  const tube = (stations: readonly (readonly [number, number])[], count: number) =>
    loft(stations.map(([along, radius]) => oval(along, radius, radius * 0.94, count)), { caps: false }).rotateX(-Math.PI / 2);
  return join(
    ink(loft([...FACE].reverse().map(ring(-1)).concat(BACK.slice(0, -1).reverse().map(ring(1))), { caps: false, flip: true, fold: 75 }), 'paper', { tone: ({ x, z }) => (Math.hypot(x, z + MIDDLE) - 0.5) * 0.3 }),
    ink(tube(CUFF, 10), 'paper'),
    ink(tube(CORD, 8), 'vermilion'),
  );
}

const build: BuildModel = () => {
  const wool = mitten();
  const { hub, axle, tilt } = BEATER;
  return {
    class: 'fitting',
    parts: ([['first', -1], ['second', 1]] as const).flatMap(([name, side], i): ModelPart[] => [
      // In the shade of the strip above, like the whole Shaker.
      { name: `mitten-${name}`, material: 'solid', castsShadow: false, position: new Vector3(side * hub, axle.y, axle.z), rotation: new Euler(-tilt, -side * FELT.aside, 0), geometry: wool },
      // The nut is the button of the cuff.
      { name: `nut-${i}`, material: 'solid', castsShadow: false, parent: `mitten-${name}`, position: new Vector3(0, -BUTTON.out, -BUTTON.along), rotation: new Euler(Math.PI, 0, 0), geometry: brassNut() },
    ]),
  };
};

export default build;
