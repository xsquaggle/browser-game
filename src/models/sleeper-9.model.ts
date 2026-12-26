/** Always the first to be asleep. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('bottle', 1),
  hair: 'cropped',
  hairInk: 'timber',
  skin: 'umber',
  coat: 'lilac',
  trim: 'vermilion',
});

export default build;
