/**
 * Planter: a big star on a shaft across the strip, with a tree on every point.
 *
 * What the silhouette says: a star standing on a very low frame, with trees on its points. The star
 * slides to the lane where the next tree belongs, comes down turning, and leaves the lowest one
 * behind. The trees always stand upright, like the cars of a Ferris wheel, and grow on the way
 * round, so whoever looks can tell which one is next. All kinds that grow on the land are on it.
 */
import { Shape, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { GROWN, STAR, stocky } from '../techart/animations/planter.animation.ts';
import { around, block, ink, join, plate, turned } from './kit.ts';
import { RAIL } from './measures.ts';
import { bolts, lampNeck, pegDrumMount, sill } from './parts/machine-parts.ts';
import broad from './tree-2.model.ts';
import poplar from './tree-3.model.ts';
import fir from './tree.model.ts';
import type { BuildModel, ModelPart } from './types.ts';

const { points: POINTS, reach: REACH } = STAR;
const THICK = 0.42;
/** From the face of the star to the middle of the trees. Any nearer and they would grow into it. */
const PIN = 0.46;
/**
 * What the star carries, clockwise from the top. `size` is how large a tree leaves the star, next to the
 * one on the land, which starts at 0.55. `wide` makes up for how broad the kind is by itself, and `lift`
 * is how far it is pushed towards the light, as a tone. The broad one must not look like a mushroom, so its
 * crown is nearly as tall as it is wide, some trunk shows over the pin, and its smaller clouds sit in front
 * and behind.
 */
const FIR = { model: fir, size: 0.54, wide: 1, lift: 0.5, turn: 0 };
const BROAD = { model: broad, size: 0.72, wide: 0.62, lift: 0.5, turn: 2.4 };
const POPLAR = { model: poplar, size: 0.56, wide: 1, lift: 0.2, turn: 0 };
const LOAD = [FIR, BROAD, FIR, POPLAR, FIR];
/** Where trees can stand, across the strip. */
const LANES = [-2, -1, 0, 1, 2];

/** Round points at `tip` from the middle, and a sharp valley between each two. */
function starShape(tip: number, round: number, valley: number): Shape {
  const outline: Vector2[] = [];
  const at = (angle: number, radius: number) => new Vector2(Math.sin(angle) * radius, Math.cos(angle) * radius);
  for (let i = 0; i < POINTS; i++) {
    const point = (i / POINTS) * Math.PI * 2;
    for (const turn of [1.2, 0.8, 0.4, 0, -0.4, -0.8, -1.2]) outline.push(at(point - turn, round).add(at(point, tip)));
    outline.push(at(point + Math.PI / POINTS, valley));
  }
  return new Shape(outline.reverse());
}

/** It stands behind the origin, because the trees hang in front of it and those have to find the lane. */
function star(): BufferGeometry {
  const face = THICK / 2;
  const pin = [[0.11, 0], [0.11, PIN + 0.04], [0.16, PIN + 0.05], [0.16, PIN + 0.11], [0.1, PIN + 0.16], [0, PIN + 0.16]] as const;
  return join(
    ink(plate(starShape(REACH, 0.28, 0.7), THICK, { bevel: 0.12 }), 'brass', { tone: ({ x, y }) => Math.hypot(x, y) * 0.35 - 0.24 }),
    ink(turned([[0.56, 0], [0.56, 0.08], [0.48, 0.16], [0.38, 0.18], [0.38, 0.28], [0.34, 0.32], [0, 0.32]], 24).rotateX(Math.PI / 2).translate(0, 0, face), 'vermilion'),
    ...around(POINTS, () => ink(turned(pin, 12).rotateX(Math.PI / 2).translate(0, REACH, face), 'vermilion'), 'z'),
  ).translate(0, 0, -face - PIN);
}

/** A tree from the land, as small as it is while it still grows on the star. */
function sapling({ model, size, wide, lift, turn }: (typeof LOAD)[number], grown: number): BufferGeometry {
  const geometry = model().parts[0]!.geometry.rotateY(turn);
  // Lighter on the side that faces the audience, or it would sink into the dark by night.
  const normal = geometry.getAttribute('normal');
  const inks = geometry.getAttribute('ink');
  for (let i = 0; i < inks.count; i++) {
    const more = lift * Math.min(1, Math.max(0, normal.getZ(i) * 2 + 0.4));
    inks.setY(i, Math.min(255, inks.getY(i) + Math.round(more * 127)));
  }
  const tall = size * grown;
  const across = tall * wide * stocky(grown);
  return geometry.scale(across, tall, across);
}

/** One side of the frame: a low A, and on it the mast that the shaft goes up and down. */
function trestle(side: 1 | -1): BufferGeometry[] {
  const foot = RAIL.foot + 0.4;
  const half = [[1.86, foot], [1.2, 1.0], [0.9, 1.3]] as const;
  const gap = [[0.85, 0.82], [1.36, foot]] as const;
  const mirrored = (points: readonly (readonly [number, number])[]) => [...points].reverse().map(([x, y]) => [-x, y] as const);
  const outline = [...half, ...mirrored(half), ...mirrored(gap), ...gap];
  const z = side * RAIL.z;
  // The front one is taller, for the drum and the arm of its pointer.
  const top = side > 0 ? 4.24 : 3.42;
  return [
    ink(plate(outline, 0.36, { bevel: 0.09 }).translate(0, 0, z), 'bottle', { tone: ({ y }) => (y - 0.9) * 0.16 }),
    ink(block(0.38, top - 1.2, 0.3, { bevel: 0.07 }).translate(0, 1.2, z), 'bottle', { tone: ({ y }) => (y - 2.6) * 0.12 }),
    sill(side),
    ...[-1.58, 1.58].map((x) => bolts(3, 0.12, 0.05, 0.18).rotateY(side > 0 ? 0 : Math.PI).translate(x, 0.02, z)),
  ];
}

/** Square, so that the star cannot turn on it by itself. A brass ring marks every lane. */
function shaft(): BufferGeometry {
  const thick = 0.42;
  const across = (size: number, length: number, bevel: number) => block(size, size, length, { bevel }).translate(0, -size / 2, 0);
  return join(
    ink(across(thick, RAIL.z * 2 - 0.4, 0.06), 'vermilion', { tone: -0.12 }),
    ...LANES.map((z) => ink(across(thick + 0.07, 0.13, 0.03).translate(0, 0, z), 'brass')),
    // The collars that ride on the masts.
    ...[-1, 1].map((side) => ink(block(0.76, 0.42, 0.5, { bevel: 0.08 }).translate(0, -0.21, side * (RAIL.z - 0.05)), 'vermilion')),
  );
}

const build: BuildModel = () => ({
  class: 'machine',
  firstLook: { turn: 16 },
  parts: [
    {
      name: 'frame',
      material: 'solid',
      geometry: join(...trestle(1), ...trestle(-1), ...pegDrumMount(), lampNeck([0, 3.7, RAIL.z])),
    },
    { name: 'shaft', material: 'solid', position: new Vector3(0, STAR.hub, 0), geometry: shaft() },
    { name: 'star', material: 'solid', parent: 'shaft', geometry: star() },
    ...LOAD.map((kind, i): ModelPart => {
      const angle = (i / POINTS) * Math.PI * 2;
      return {
        name: `tree-${i}`,
        material: 'solid',
        parent: 'shaft',
        castsShadow: false,
        position: new Vector3(Math.sin(angle) * REACH, Math.cos(angle) * REACH, 0),
        geometry: sapling(kind, GROWN[i]!),
      };
    }),
  ],
});

export default build;
