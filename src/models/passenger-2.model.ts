/** The child in the sailor cap, who says what everybody thinks. Kneels on the bench at the right of the first picture. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'sailor',
  hatInks: { main: 'paper', trim: 'vermilion' },
  hair: 'curls',
  hairInk: 'plum',
  skin: 'umber',
  coat: 'navy',
  collar: 'sailor',
  trim: 'paper',
  size: 0.8,
});

export default build;
