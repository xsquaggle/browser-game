/** Two ranges on a piece of the narrow strip that runs behind the other one, with foothills, woods and a hamlet. */
import house2 from './house-2.model.ts';
import house from './house.model.ts';
import { BAY, CELL, MOUNTAIN_WIDTH } from './measures.ts';
import { mountains } from './parts/mountains.ts';
import { flatLand, highLand, placed, sample } from './parts/sample.ts';
import tree2 from './tree-2.model.ts';
import tree from './tree.model.ts';
import type { BuildModel, SceneryModel } from './types.ts';

const scenery = (model: BuildModel) => model() as SceneryModel;

/** The Horn and the Twins, and which foothill stands on which place before them. */
const PICKS = [[0, 6, 7], [2, 7, 6]];

/** By day the sunny side of a mountain has the very color of the floor in the model room, so here it is one step darker. */
const ROCK = -0.35;

const build: BuildModel = () => {
  const things = [
    [tree, -3.5, 1.35], [tree, -3.15, 1.6], [tree2, -0.2, 1.4], [tree, 0.15, 1.65], [tree, 3.25, 1.45], [tree, 3.55, 1.1],
    [house, -0.75, 1.5], [house2, 0.65, 1.4],
  ] as const;
  return sample({
    width: MOUNTAIN_WIDTH,
    ground: flatLand(MOUNTAIN_WIDTH, [{ ink: 'meadow', furrowed: false }, { ink: 'lime', furrowed: false }]),
    land: highLand(MOUNTAIN_WIDTH, PICKS.flatMap((picks, section) => mountains.rises.map(({ cell, across, fields }, i) => (
      { landform: mountains.landforms[picks[i]!]!, x: (section - 0.5) * BAY + (cell - 3.5) * CELL, z: across, inks: fields[0]!, tone: ROCK })))),
    things: things.map(([model, x, z]) => placed(scenery(model), x, z, { size: 0.5 })),
  });
};

export default build;
