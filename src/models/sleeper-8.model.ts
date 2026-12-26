/** A gentleman with a red cap and a broad back. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('vermilion', -1),
  hair: 'fringe',
  hairInk: 'rust',
  skin: 'fair',
  coat: 'paper',
  trim: 'bottle',
  girth: 1.08,
});

export default build;
