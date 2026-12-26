/** A lady with red hair. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('bottle', 1),
  hair: 'bob',
  hairInk: 'rust',
  skin: 'fair',
  coat: 'lilac',
  trim: 'bottle',
});

export default build;
