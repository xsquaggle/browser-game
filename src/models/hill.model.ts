/** Bare hills on a piece of the strip, as the Crimper leaves them. The same hills as in `grass.model.ts`. */
import { CELL, STRIP_WIDTH } from './measures.ts';
import { bareHill, hillOf, hillShapes, hills } from './parts/hills.ts';
import type { HillShape } from './parts/hills.ts';
import type { Landform } from './parts/relief.ts';
import { flatLand, highLand, sample } from './parts/sample.ts';
import type { BuildModel } from './types.ts';

/**
 * Which shape stands on which of the five places. Higher than in the game, where they have to pass under
 * the machines, and one much higher than the rest, so that the outline alone says what it is.
 */
export const SHAPES: readonly HillShape[] = [0, 2, 3, 4, 5].map((pick) => {
  const shape = hillShapes[pick]!;
  return { ...shape, height: shape.height * (pick === 0 ? 1.8 : 1.45) };
});

/** Nobody in the game sees a hill from behind, or this close. So here the valleys go all the way round, and outlines are rounder. */
function fromAllSides(shape: HillShape): Landform {
  const height = shape === SHAPES[0] ? 0.24 : shape.valley!.height;
  return { ...hillOf(shape), bare: () => bareHill({ ...shape, valley: { height, tone: 'shade' } }, { folded: 28, piece: 0.2 }) };
}

const build: BuildModel = () => sample({
  width: STRIP_WIDTH,
  ground: flatLand(STRIP_WIDTH, [{ ink: 'paper', furrowed: false }]),
  land: highLand(STRIP_WIDTH, hills.rises.map(({ cell, across }, i) => ({ landform: fromAllSides(SHAPES[i]!), x: (cell - 3.5) * CELL, z: across }))),
});

export default build;
