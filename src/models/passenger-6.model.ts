/** The grandmother in the headscarf. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'scarf',
  hatInks: { main: 'vermilion', trim: 'paper' },
  hair: 'hidden',
  hairInk: 'paper',
  skin: 'tan',
  coat: 'lilac',
  collar: 'shawl',
  trim: 'plum',
  girth: 1.08,
});

export default build;
