import { Simulation, createState } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';

/** The state that a new player starts from. Every new game has its own seed. */
export function newGame(): SimState {
  const simulation = new Simulation(createState(Math.floor(Math.random() * 2 ** 32)));
  // PLACEHOLDER: something to look at until the rules decide what a new game holds.
  for (const bay of [1, 3]) {
    simulation.dispatch({ type: 'place', kind: 'test-machine', strip: 'near', run: 'stage', bay });
  }
  return structuredClone(simulation.state) as SimState;
}
