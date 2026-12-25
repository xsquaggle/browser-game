/** The hiker with a feather in the hat. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'feather',
  hatInks: { main: 'pine', trim: 'paper' },
  hair: 'bob',
  hairInk: 'wheat',
  skin: 'fair',
  coat: 'rust',
  collar: 'scarf',
  trim: 'paper',
});

export default build;
