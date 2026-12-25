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
/** The deck under the sleepers. */
const DECK = { top: sleepers - 0.14, thick: 0.4, half: 1.75 } as const;
/** Under the locomotive it lies lower and carries no track. There `roller-bed` stands, with rails of its own. */
const ROLLERS = { from: 19, to: 24.8, top: -3.05, thick: 0.3 } as const;

function trestle(): BufferGeometry[] {
  const pieces: BufferGeometry[] = [];
  const deck = (x0: number, x1: number, y = DECK.top, thick: number = DECK.thick) =>
    ink(block(x1 - x0, thick, DECK.half * 2, { bevel: 0.06 }).translate((x0 + x1) / 2, y - thick, z), 'bottle', { tone: 0.05 });
  pieces.push(deck(from, ROLLERS.from), deck(ROLLERS.to, to), deck(ROLLERS.from - 0.2, ROLLERS.to + 0.2, ROLLERS.top, ROLLERS.thick));
  // From one height to the other.
  for (const x of [ROLLERS.from - 0.1, ROLLERS.to + 0.1]) pieces.push(ink(span([x - 0.1, ROLLERS.top - 0.05, z - DECK.half + 0.05], [x + 0.1, DECK.top - DECK.thick + 0.05, z + DECK.half - 0.05]), 'bottle', { tone: -0.1 }));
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
  for (const x of POSTS.filter((x) => x > from && x < 36)) {
    const under = x > ROLLERS.from && x < ROLLERS.to ? ROLLERS.top - ROLLERS.thick : DECK.top - DECK.thick;
    const bracket = [[-4.05, -0.72], [3.3, -0.72], [3.62, under], [reach, under], [reach, under - 0.34], ...curve([[reach - 0.4, under - 0.42], [3.6, under - 0.75], [0, -4.1], [-4.05, -7.4]], 6)] as [number, number][];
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
