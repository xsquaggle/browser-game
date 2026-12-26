/** The lady with curlers, the only one without a cap. */
import { sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  extra: 'curlers',
  hair: 'hidden',
  hairInk: 'timber',
  skin: 'fair',
  coat: 'lilac',
  trim: 'plum',
});

export default build;
