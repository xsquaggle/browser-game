/**
 * Felt, a fitting for the Shaker: a woollen mitten over each beater, laced at the handle.
 *
 * What the silhouette says: the two pretzels of cane have become a pair of mittens with their thumbs together. They
 * land without a rattle, and the ground stays where it is.
 */
import { Euler, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FELT } from '../techart/animations/felt.animation.ts';
import { ink, join } from './kit.ts';
import { brassNut } from './parts/fitting-parts.ts';
import { loft, oval } from './parts/loft.ts';
import { BEATER } from './shaker.model.ts';
import type { BuildModel, ModelPart } from './types.ts';

/** From the axle to the middle of the clover, whose three leaves the wool covers with round lobes. */
const MIDDLE = 1.277;
const LOBE = { from: 0.48, radius: 0.54 };
/** Between two of them it is filled up, and they are the hand. The third is the thumb, which is thinner. */
const HAND = 0.83;
const THUMB = { from: 0.49, radius: 0.515 };
const NOTCH = 0.5;
const POINTS = 20;
/** The wool from its edge to the middle: the share of the way out, and how thick it is on a lobe and in the notch between two. */
const RINGS = [[1, 0, 0], [0.9, 0.56, 0.6], [0.54, 1, 0.84], [0, 0.88, 0.88]] as const;
/** The cuff from its open end: how far from the axle, and its radius. The cord is tied around it. */
const CUFF = [[0.3, 0.27], [0.8, 0.29]] as const;
const CORD = [[0.36, 0.27], [0.4, 0.33], [0.5, 0.33], [0.54, 0.27]] as const;
const BUTTON = { along: 0.45, out: 0.3 };

const THIRD = (Math.PI * 2) / 3;

/** How far the edge of the wool is from the middle. An angle of 0 points away from the handle, and the thumb is at a negative one. */
function edge(angle: number): number {
  const off = angle - Math.round(angle / THIRD) * THIRD;
  const lobe = ({ from, radius }: typeof LOBE) => from * Math.cos(off) + Math.sqrt(Math.max(0, radius ** 2 - (from * Math.sin(off)) ** 2));
  if (angle >= 0) {
    const between = Math.abs(angle - THIRD / 2);
    return between < THIRD / 4 ? HAND / Math.cos(between) ** 0.6 : lobe(LOBE);
  }
  const thumb = Math.max(NOTCH, lobe(THUMB));
  // From the tip of the hand down into the notch.
  return angle > -THIRD / 2 ? thumb + (lobe(LOBE) - thumb) * Math.cos(angle * 1.5) : thumb;
}

/** One mitten along -z, with y = 0 in the middle of the wool. Turned over it is the one for the other hand, so both its sides are finished. */
function mitten(): BufferGeometry {
  const ring = (side: 1 | -1) => ([share, onLobe, inNotch]: readonly [number, number, number]) =>
    Array.from({ length: POINTS }, (_, i) => {
      const even = ((i / POINTS) * 2 - 1) * Math.PI;
      // More of them where the outline is seen, and fewer at the cuff.
      const angle = even - 0.2 * Math.sin(even);
      const notch = angle > 0 && angle < THIRD ? 0 : (1 - Math.cos(angle * 3)) / 2;
      // Around the end of the handle there has to be more.
      const cuff = share === 1 || share === 0 ? 0 : 0.22 * Math.max(0, -Math.cos(angle)) ** 8;
      const out = edge(angle) * share;
      return [Math.sin(angle) * out, side * FELT.thick * (onLobe + (inNotch - onLobe) * notch + cuff), -MIDDLE - Math.cos(angle) * out] as const;
    });
  const tube = (stations: readonly (readonly [number, number])[], count: number) =>
    loft(stations.map(([along, radius]) => oval(along, radius, radius * 0.94, count)), { caps: false }).rotateX(-Math.PI / 2);
  return join(
    ink(loft([...[...RINGS].reverse().map(ring(-1)), ...RINGS.slice(1).map(ring(1))], { caps: false, flip: true, fold: 75 }), 'paper', { tone: ({ x, z }) => (Math.hypot(x, z + MIDDLE) - 0.5) * 0.3 }),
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
      { name: `mitten-${name}`, material: 'solid', castsShadow: false, position: new Vector3(side * hub, axle.y, axle.z), rotation: new Euler(-tilt, -side * FELT.aside, side < 0 ? Math.PI : 0), geometry: wool },
      // The nut is the button of the cuff.
      { name: `nut-${i}`, material: 'solid', castsShadow: false, parent: `mitten-${name}`, position: new Vector3(0, -side * BUTTON.out, -BUTTON.along), rotation: new Euler(side > 0 ? Math.PI : 0, 0, 0), geometry: brassNut() },
    ]),
  };
};

export default build;
