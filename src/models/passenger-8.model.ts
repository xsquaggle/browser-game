/** The gentleman in the turban. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'turban',
  hatInks: { main: 'lilac', trim: 'lilac' },
  hair: 'beard',
  hairInk: 'navy',
  skin: 'umber',
  coat: 'meadow',
  collar: 'turned-up',
  trim: 'pine',
});

export default build;
