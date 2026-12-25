/** Works that follow the real rules, for hearing and measuring what a player hears. */
import { Simulation, TICKS_PER_SECOND, createState, readSave } from '../../sim/index.ts';
import type { Command, ReadonlyState, SimEvent } from '../../sim/index.ts';

export class RealFactory {
  readonly #simulation: Simulation;
  #owed = 0;

  /** Starts from the text of a saved game. */
  constructor(from: string) {
    if (from === 'new game') {
      this.#simulation = new Simulation(createState());
      return;
    }
    const save = readSave(from);
    if (!save.ok) throw new Error(`This is not a saved game: ${save.detail}`);
    this.#simulation = new Simulation(save.state);
  }

  get state(): ReadonlyState {
    return this.#simulation.state;
  }

  dispatch(command: Command): void {
    const result = this.#simulation.dispatch(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
  }

  /** Lets time pass. Returns what happened, and how far it is into the next tick. */
  advance(seconds: number): { events: SimEvent[]; alpha: number } {
    this.#owed += seconds * TICKS_PER_SECOND;
    for (; this.#owed >= 1; this.#owed--) this.#simulation.step();
    return { events: this.#simulation.takeEvents(), alpha: this.#owed };
  }
}
