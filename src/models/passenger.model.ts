/** The gentleman under the top hat. He sits at the left of the first picture. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'topper',
  hatInks: { main: 'navy', trim: 'paper' },
  hair: 'cropped',
  hairInk: 'rust',
  skin: 'fair',
  coat: 'plum',
  collar: 'turned-up',
  trim: 'paper',
});

export default build;
