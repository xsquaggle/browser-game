/**
 * What carries the stage run and the train: two rails for the machines, cross beams under the
 * strip, tall posts behind it, and the trestle in front on which the train stands. Nothing
 * stands in front of land. The posts reach the cellar floor, where later runs hang from them.
 */
import type { BufferGeometry } from 'three';
import { block, curve, ink, join, plate } from './kit.ts';
import { POSTS, crossBeam, post, rails } from './parts/runs.ts';
import { span } from './parts/ironwork.ts';
import { LEVEL, TRACK } from './parts/shed-measures.ts';
import type { BuildModel } from './types.ts';

const { z, gauge, top, sleepers, from, to } = TRACK;
/** The deck under the sleepers, and the gap in it and in the rails, which `roller-bed` fills. */
const DECK = { top: sleepers - 0.14, thick: 0.4, half: 1.75 } as const;
const ROLLERS = { from: 19, to: 24.8, half: 0.95, bottom: -3 } as const;

function trestle(): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  const deck = (x0: number, x1: number, z0: number, z1: number) =>
    ink(block(x1 - x0, DECK.thick, z1 - z0, { bevel: 0.06 }).translate((x0 + x1) / 2, DECK.top - DECK.thick, (z0 + z1) / 2), 'bottle', { tone: 0.05 });
  // Two long beams, with boards between them except over the rollers.
  pieces.push(deck(from, to, z - DECK.half, z - ROLLERS.half), deck(from, to, z + ROLLERS.half, z + DECK.half));
  pieces.push(deck(from, ROLLERS.from, z - ROLLERS.half, z + ROLLERS.half), deck(ROLLERS.to, to, z - ROLLERS.half, z + ROLLERS.half));
  pieces.push(ink(span([ROLLERS.from - 0.1, ROLLERS.bottom - 0.14, z - ROLLERS.half - 0.1], [ROLLERS.to + 0.1, ROLLERS.bottom, z + ROLLERS.half + 0.1]), 'bottle', { tone: -0.3 }));
  for (const side of [-1, 1]) pieces.push(ink(span([ROLLERS.from - 0.1, ROLLERS.bottom, z + side * (ROLLERS.half + 0.1)], [ROLLERS.to + 0.1, DECK.top - 0.1, z + side * ROLLERS.half]), 'bottle', { tone: -0.3 }));
  for (let x = from + 0.45; x < to - 0.2; x += 0.86) {
    if (x > ROLLERS.from - 0.25 && x < ROLLERS.to + 0.25) continue;
    pieces.push(ink(block(0.42, 0.14, 3.0, { bevel: 0.03 }).translate(x, sleepers - 0.14, z), 'timber'));
  }
  for (const side of [-1, 1]) {
    for (const [x0, x1] of [[from + 0.15, ROLLERS.from], [ROLLERS.to, to - 0.15]] as const) {
      pieces.push(ink(block(x1 - x0, top - sleepers, 0.15, { bevel: 0.03 }).translate((x0 + x1) / 2, sleepers, z + side * gauge), 'brass'));
    }
  }
  // Curved brackets reach forward from the posts, under the strip.
  const reach = z + DECK.half - 0.1;
  const under = DECK.top - DECK.thick;
  const bracket = [[-4.05, -0.72], [3.3, -0.72], [3.62, under], [reach, under], [reach, under - 0.34], ...curve([[reach - 0.4, under - 0.42], [3.6, under - 0.75], [0, -4.0], [-4.05, -7.4]], 6)] as [number, number][];
  for (const x of POSTS.filter((x) => x > from && x < 36)) {
    pieces.push(ink(plate(bracket, 0.34, { bevel: 0.05 }).rotateY(-Math.PI / 2).translate(x, 0, 0), 'bottle', { tone: ({ y }) => -0.1 + (y + 3) * 0.06 }));
  }
  return pieces;
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'frame',
      material: 'solid',
      geometry: join(...POSTS.map((x) => post(x, LEVEL.stage)), ...rails(LEVEL.stage, 1), ...POSTS.map((x) => crossBeam(x, LEVEL.stage, 1))),
    },
    { name: 'trestle', material: 'solid', geometry: join(...trestle()) },
  ],
});

export default build;
