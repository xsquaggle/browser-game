/** The child, who lets a bear hang out of one hand. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('vermilion', -1),
  extra: 'bear',
  hair: 'cropped',
  hairInk: 'brass',
  skin: 'fair',
  coat: 'paper',
  trim: 'vermilion',
  size: 0.84,
});

export default build;
