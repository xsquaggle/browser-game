/** The lady whose bun is bigger than her hat. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'pillbox',
  hatInks: { main: 'vermilion', trim: 'rust' },
  hair: 'cropped',
  hairInk: 'rust',
  skin: 'fair',
  coat: 'bottle',
  collar: 'round',
  trim: 'rust',
  girth: 0.94,
});

export default build;
