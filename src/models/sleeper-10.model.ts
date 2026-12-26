/** An old gentleman with white hair. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('vermilion', 1),
  hair: 'cropped',
  hairInk: 'paper',
  skin: 'tan',
  coat: 'paper',
  trim: 'plum',
});

export default build;
