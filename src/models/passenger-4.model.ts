/** The nun. Her cornette is wider than she is. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'cornette',
  hatInks: { main: 'paper', trim: 'paper' },
  hair: 'hidden',
  hairInk: 'plum',
  skin: 'fair',
  coat: 'dusk',
  collar: 'round',
  trim: 'paper',
});

export default build;
