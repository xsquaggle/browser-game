/** A gentleman under a green cap. Most of the others move like this one. */
import { short, sleeper } from './parts/sleepers.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => sleeper({
  cap: short('bottle', 1),
  hair: 'fringe',
  hairInk: 'paper',
  skin: 'tan',
  coat: 'paper',
  trim: 'lilac',
});

export default build;
