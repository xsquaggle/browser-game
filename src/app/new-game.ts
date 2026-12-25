import { createState } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';

/** The state that a new player starts from. Every new game has its own seed. */
export function newGame(): SimState {
  return createState(Math.floor(Math.random() * 2 ** 32));
}
