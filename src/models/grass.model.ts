/** The hills of `hill.model.ts` once grass is on them, with a field on either side. */
import { SHAPES } from './hill.model.ts';
import { CELL, STRIP_WIDTH } from './measures.ts';
import { hillOf, hills } from './parts/hills.ts';
import { flatLand, highLand, sample } from './parts/sample.ts';
import type { BuildModel } from './types.ts';

/** Which of its pairs of fields each hill has. No wheat, or gold would be the strongest color of a piece that shows grass. */
const FIELDS = [0, 2, 0, 0, 0];

const build: BuildModel = () => sample({
  width: STRIP_WIDTH,
  ground: flatLand(STRIP_WIDTH, [{ ink: 'lime', furrowed: true }, { ink: 'meadow', furrowed: false }, { ink: 'meadow', furrowed: false }, { ink: 'lime', furrowed: true }]),
  land: highLand(STRIP_WIDTH, hills.rises.map(({ cell, across, fields }, i) => ({ landform: hillOf(SHAPES[i]!), x: (cell - 3.5) * CELL, z: across, inks: fields[FIELDS[i]!]! }))),
});

export default build;
