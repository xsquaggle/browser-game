/**
 * What a carriage on another's roof stands on: a yoke across the roof, with a wedge under each sill. There are four
 * under each upper carriage, at `CARRIAGE_SIZE.saddles`. Its height is that of the upper carriage's origin.
 */
import type { BufferGeometry } from 'three';
import { block, ink, join, plate } from './kit.ts';
import type { BuildModel } from './types.ts';

/** Seen from the end: hollow where it lies on the roof below, with a step for the sill, and a cheek outside it that comes up to the body. */
function wedge(side: number): BufferGeometry {
  const outline: [number, number][] = [[0.8, 0.63], [1, 0.58], [1.2, 0.5], [1.4, 0.375], [1.5, 0.275], [1.57, 0.16], [1.68, 0.2], [1.5, 0.98], [1.1, 0.98], [1.1, 0.7], [0.8, 0.7]];
  const piece = plate(outline.reverse(), 0.72, { bevel: 0.05 }).rotateY(-Math.PI / 2);
  return ink(side < 0 ? piece.rotateY(Math.PI) : piece, 'bottle', { tone: 0.15 });
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [{
    name: 'saddle',
    material: 'solid',
    geometry: join(wedge(1), wedge(-1), ink(block(0.56, 0.2, 2.0, { bevel: 0.04 }).translate(0, 0.74, 0), 'bottle')),
  }],
});

export default build;
