/** The gentleman who leans out of the last window, under a cap two metres long. */
import { LONG, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: LONG,
  hair: 'cropped',
  hairInk: 'timber',
  skin: 'fair',
  coat: 'paper',
  trim: 'bottle',
});

export default build;
