import { applyCommand, checkCommand, createState, tickState } from './rules.ts';
import type { Command, CommandResult, ReadonlyState, SimEvent, SimState } from './types.ts';

/**
 * Holds one state and is the only thing that writes to it. Commands apply between
 * ticks, so a run is fully described by its first state and the tick at which each
 * command arrived.
 */
export class Simulation {
  readonly #state: SimState;
  #events: SimEvent[] = [];

  /** Takes ownership of `state`. Do not keep another reference to it. */
  constructor(state: SimState = createState()) {
    this.#state = state;
  }

  get state(): ReadonlyState {
    return this.#state;
  }

  /** What dispatch() would answer, without doing it. For previews. */
  check(command: Command): CommandResult {
    return checkCommand(this.#state, command);
  }

  dispatch(command: Command): CommandResult {
    return applyCommand(this.#state, command, (event) => this.#events.push(event));
  }

  /** One tick, collecting events for the frame that follows. */
  step(): void {
    tickState(this.#state, (event) => this.#events.push(event));
  }

  /** Many ticks at full speed with events dropped: tests, balance runs, time away. */
  fastForward(ticks: number): void {
    for (let i = 0; i < ticks; i++) tickState(this.#state, ignore);
  }

  /** Returns the events since the last call and forgets them. */
  takeEvents(): SimEvent[] {
    const events = this.#events;
    this.#events = [];
    return events;
  }
}

function ignore(): void {}
