/** The lady under the very wide brim. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'wide-brim',
  hatInks: { main: 'wheat', trim: 'vermilion' },
  hair: 'chignon',
  hairInk: 'plum',
  skin: 'tan',
  coat: 'pine',
  collar: 'cape',
  trim: 'paper',
});

export default build;
