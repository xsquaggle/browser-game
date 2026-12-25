/**
 * The bar that the end of the strip is drawn by at the splice: brass above and below the paper, with a
 * red knob at either side, so that the eye can follow the end wherever it goes. The upper bar is two
 * levers that meet in the middle. When the knobs drop, they fly open. The origin is on the strip's
 * surface, x along the strip.
 */
import { Vector3 } from 'three';
import { block, ink, join, turned } from './kit.ts';
import { STRIP_WIDTH } from './measures.ts';
import type { BuildModel, ModelPart } from './types.ts';

/** Just outside of the boards under the strip. */
const SIDE = STRIP_WIDTH / 2 + 0.28;
const TOP = 0.03;
const UNDER = -0.62;

/** Half of the upper bar with its knob, from the hinge at the side. */
function lever(name: string, at: 1 | -1): ModelPart {
  const knob: [number, number][] = [[0.1, 0], [0.1, 0.12], [0.24, 0.2], [0.29, 0.36], [0.24, 0.52], [0.1, 0.6], [0, 0.61]];
  return {
    name,
    material: 'solid',
    parent: 'bar',
    position: new Vector3(0, TOP, at * SIDE),
    geometry: join(
      ink(block(0.2, 0.13, SIDE - 0.01, { bevel: 0.04 }).translate(0, 0, (-at * SIDE) / 2), 'brass', { tone: 0.12 }),
      ink(block(0.22, 0.42, 0.12, { bevel: 0.04 }).translate(0, -0.15, at * 0.14), 'brass', { tone: 0.12 }),
      ink(turned(knob, 20).rotateX((at * Math.PI) / 2).translate(0, -0.25, at * 0.16), 'vermilion', { tone: 0.12 }),
    ),
  };
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    {
      name: 'bar',
      material: 'solid',
      geometry: join(
        ink(block(0.2, 0.13, SIDE * 2, { bevel: 0.04 }).translate(0, UNDER, 0), 'brass', { tone: -0.1 }),
        ...[1, -1].map((at) => ink(block(0.26, 0.8, 0.14, { bevel: 0.04 }).translate(0, UNDER / 2 + 0.02, at * SIDE), 'brass', { tone: 0.12 })),
      ),
    },
    lever('near', 1),
    lever('far', -1),
  ],
});

export default build;
