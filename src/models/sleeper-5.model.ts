/** Sleeps with a mask on, and a plum cap over it. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('plum', -1),
  extra: 'mask',
  hair: 'cropped',
  hairInk: 'timber',
  skin: 'tan',
  coat: 'paper',
  trim: 'plum',
});

export default build;
