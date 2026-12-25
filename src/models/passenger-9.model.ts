/** The young man in the straw boater. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'boater',
  hatInks: { main: 'wheat', trim: 'navy' },
  hair: 'cropped',
  hairInk: 'timber',
  skin: 'tan',
  coat: 'paper',
  collar: 'turned-up',
  trim: 'navy',
});

export default build;
