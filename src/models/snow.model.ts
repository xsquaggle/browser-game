/**
 * A wood, a house and sheep on a piece of the strip, for the renderer to snow on, as it does in the
 * game (`turntable.ts`). Nothing here is white by itself, so that the snow can slide off.
 */
import house from './house.model.ts';
import { STRIP_WIDTH } from './measures.ts';
import { flatLand, hedge, placed, sample } from './parts/sample.ts';
import sheep2 from './sheep-2.model.ts';
import sheep3 from './sheep-3.model.ts';
import sheep from './sheep.model.ts';
import tree2 from './tree-2.model.ts';
import tree from './tree.model.ts';
import type { BuildModel, SceneryModel } from './types.ts';

const scenery = (model: BuildModel) => model() as SceneryModel;

const build: BuildModel = () => sample({
  width: STRIP_WIDTH,
  ground: flatLand(STRIP_WIDTH, [{ ink: 'meadow', furrowed: false }, { ink: 'lime', furrowed: false }]),
  things: [
    hedge(0),
    placed(scenery(tree), -2.9, -1.7),
    placed(scenery(tree), -1.7, -2.2, { size: 0.86, turn: 70 }),
    placed(scenery(tree2), -3.1, 0.1, { size: 0.9 }),
    placed(scenery(tree), -1.6, -0.5, { size: 1.08, turn: 160 }),
    placed(scenery(house), 2.0, -0.9),
    placed(scenery(sheep2), 3.25, 0.7, { turn: 180 }),
    placed(scenery(sheep3), 1.75, 2.0),
    placed(scenery(sheep), -2.2, 1.9, { turn: 180 }),
  ],
});

export default build;
