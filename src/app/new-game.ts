import { stateWith } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';

/** The state that a new player starts from. Every new game has its own seed. */
export function newGame(): SimState {
  const seed = Math.floor(Math.random() * 2 ** 32);
  // PLACEHOLDER: nothing on the page can turn the crank yet, so the first minute is skipped. Once
  // the interface has a crank, this is `createState(seed)`.
  const machines = [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '11010010' }, { kind: 'flocker', run: 'stage', bay: 1 }];
  return stateWith({ phase: 'stage', sectionsPerMinute: 10, levels: {}, machines }, seed);
}
