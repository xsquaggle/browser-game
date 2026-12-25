import type { Hat } from './hats.ts';

/** Which model wears which hat. Hats are how everyone else tells the passengers apart. */
export const FACES: Readonly<Record<Hat, string>> = {
  topper: 'passenger',
  sailor: 'passenger-2',
  'wide-brim': 'passenger-3',
  cornette: 'passenger-4',
  bowler: 'passenger-5',
  scarf: 'passenger-6',
  feather: 'passenger-7',
  turban: 'passenger-8',
  boater: 'passenger-9',
  pillbox: 'passenger-10',
  cap: 'passenger-11',
  bobble: 'passenger-12',
};
