/** A lady with a bun. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('bottle', 1),
  hair: 'chignon',
  hairInk: 'timber',
  skin: 'umber',
  coat: 'lilac',
  trim: 'paper',
});

export default build;
