/** The man in the bowler, asleep before anyone else. */
import { passenger } from './parts/people.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => passenger({
  hat: 'bowler',
  hatInks: { main: 'plum', trim: 'wheat' },
  hair: 'fringe',
  hairInk: 'paper',
  skin: 'fair',
  coat: 'wheat',
  collar: 'turned-up',
  trim: 'timber',
  girth: 1.12,
});

export default build;
