/**
 * The sky: a painted cloth on ropes, proud of its edge. It curves forward at both ends, so that a
 * passenger never sees past it. Above it runs the gallery from which it was let down.
 * The sun is a disc of its own on a wire, because it has to be moved when the train grows.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { ink, join, rod, turned } from './kit.ts';
import { arc, sheet, slab } from './parts/ironwork.ts';
import { CLOTH_Z } from './parts/shed-measures.ts';
import { BAG, ENDS, GALLERY, HALF, MIDDLE, ROPES, TOP, along, bands, bare, counterweight, pole } from './parts/sky.ts';
import type { Bands } from './parts/sky.ts';
import type { BuildModel } from './types.ts';

/** Hangs in the middle window of the first carriage, seen from the crank. Agreed with whoever models the train. */
const SUN = { x: 32.6, y: 2.6, z: CLOTH_Z + 0.4, radius: 1.5 };
/** The wire it hangs on, from there up to the left, over the locomotive. */
const WIRE = { from: [36, 5.3], to: [13.2, 13.2] } as const;

/** From the horizon up. */
const SKY: Bands = [
  [0, 0.2, 'skyEdge', 'skyEdge'],
  [0.2, 0.34, 'skyEdge', 'skyWarm'],
  [0.34, 0.5, 'skyWarm', 'skyLow'],
  [0.5, 0.7, 'skyLow', 'skyMid'],
  [0.7, 1, 'skyMid', 'skyHigh'],
];

function cloth(): BufferGeometry[] {
  return [...bands(SKY), bare(), pole()];
}

/** Height of the wire over a spot along the strip. */
const wire = (x: number): number => WIRE.from[1] + ((x - WIRE.from[0]) / (WIRE.to[0] - WIRE.from[0])) * (WIRE.to[1] - WIRE.from[1]);

/**
 * A thin painted board on one hook. Hook and rod have the sun's own colour, so that from the train
 * they vanish against the pale sky.
 */
function sun(): BufferGeometry {
  const { x, y, radius } = SUN;
  const top = wire(x) - y;
  return join(
    ink(turned([[radius, -0.05], [radius, 0.05], [0, 0.05]], 48).rotateX(Math.PI / 2), 'glow'),
    ink(sheet(arc(0, 0, radius, 0, 360, 24).slice(0, -1)).rotateY(Math.PI).translate(0, 0, -0.05), 'timber'),
    ink(rod([[0, radius - 0.12, 0], [0, top - 0.24, 0]], 0.04, { sides: 5 }), 'glow'),
    // The hook goes over the wire and ends in the open.
    ink(rod(arc(0, top - 0.06, 0.17, -90, 150, 8).map(([a, b]) => [a, b, 0] as const), 0.045, { sides: 5 }), 'glow'),
    ink(turned([[0.16, -0.06], [0.16, 0.06], [0, 0.06]], 12).rotateX(Math.PI / 2).translate(0, radius - 0.2, 0), 'glow'),
  );
}

/** The gallery, the ropes and the sandbags that balance the cloth. */
function rigging(): BufferGeometry[] {
  const { y, z } = GALLERY;
  const [from, to] = [MIDDLE - HALF - ENDS - 1.5, MIDDLE + HALF + ENDS + 1.5];
  const length = to - from;
  const pieces = [
    ink(slab(length, 0.24, 1.7).translate(MIDDLE, y - 0.24, z), 'navy', { tone: 0.35 }),
    ink(slab(length, 0.36, 0.16).translate(MIDDLE, y - 0.6, z + 0.7), 'navy', { tone: 0.2 }),
    ink(slab(length, 0.09, 0.09).translate(MIDDLE, y + 1.05, z + 0.78), 'navy', { tone: 0.5 }),
    ink(slab(length, 0.07, 0.07).translate(MIDDLE, y + 0.52, z + 0.78), 'navy', { tone: 0.4 }),
  ];
  pieces.push(ink(rod([[WIRE.from[0], WIRE.from[1], SUN.z], [WIRE.to[0], WIRE.to[1], SUN.z]], 0.045, { sides: 5 }), 'bottle'));
  // It is stretched between two pulleys, each let down from the gallery on a rope of its own.
  for (const [x, low] of [WIRE.from, WIRE.to]) {
    pieces.push(
      ink(rod([[x, low + 0.1, SUN.z], [x, y, SUN.z]], 0.045, { sides: 5 }), 'bottle'),
      ink(turned([[0.34, -0.07], [0.28, -0.03], [0.28, 0.03], [0.34, 0.07], [0.1, 0.09], [0, 0.09]], 18).rotateX(Math.PI / 2).translate(x, low, SUN.z + 0.05), 'bottle'),
    );
  }
  for (let i = 0; i <= 14; i++) pieces.push(ink(slab(0.09, 1.1, 0.09).translate(from + (length * i) / 14, y, z + 0.78), 'navy', { tone: 0.4 }));
  // Hangers up into the dark.
  for (let i = 0; i <= 4; i++) pieces.push(ink(slab(0.16, 18, 0.16).translate(from + (length * i) / 4, y, z - 0.7), 'navy', { tone: 0.1 }));
  for (let i = 0; i < ROPES; i++) {
    const [x, at] = along(i / (ROPES - 1));
    pieces.push(
      ink(rod([[x, TOP - 0.1, at], [x, y + 0.2, at === CLOTH_Z ? at : z + 0.9]], 0.05, { sides: 5 }), 'paper', { tone: -0.2 }),
      // The ring in the cloth, and the pulley.
      ink(turned([[0.24, -0.05], [0.24, 0.05], [0, 0.05]], 12).rotateX(Math.PI / 2).translate(x, TOP - 0.16, at + 0.06), 'brass'),
      ink(turned([[0.3, -0.1], [0.3, 0.1], [0, 0.1]], 12).rotateX(Math.PI / 2).translate(x, y + 0.25, z + 0.95), 'brass'),
    );
    // Sandbags hang beside the rope at different heights, as if each bag had been weighed by hand.
    const low = TOP + 1.2 + ((i * 5) % 4) * 0.62;
    // The last bag hangs inboard, clear of the end rope.
    pieces.push(...counterweight(x, i === ROPES - 1 ? -BAG.out : BAG.out, low));
  }
  return pieces;
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'cloth', material: 'solid', castsShadow: false, geometry: join(...cloth()) },
    { name: 'rigging', material: 'solid', castsShadow: false, geometry: join(...rigging()) },
    { name: 'sun', material: 'solid', castsShadow: false, position: new Vector3(SUN.x, SUN.y, SUN.z), geometry: sun() },
  ],
});

export default build;
