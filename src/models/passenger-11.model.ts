/** The driver on a day off, in a flat cap. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'cap',
  hatInks: { main: 'rust', trim: 'rust' },
  hair: 'cropped',
  hairInk: 'plum',
  skin: 'umber',
  coat: 'pine',
  collar: 'scarf',
  trim: 'wheat',
});

export default build;
