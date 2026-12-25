/** The smaller child, in a knitted hat with a bobble. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'bobble',
  hatInks: { main: 'meadow', trim: 'paper' },
  hair: 'plaits',
  hairInk: 'rust',
  skin: 'fair',
  coat: 'vermilion',
  collar: 'round',
  trim: 'paper',
  size: 0.76,
});

export default build;
