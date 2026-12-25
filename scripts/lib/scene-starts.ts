import { Simulation, TICKS_PER_SECOND, hasArrived, stateWith } from '../../src/sim/index.ts';
import type { Layout, Placed, SimState } from '../../src/sim/index.ts';
import { scenarios } from './scenarios.ts';

/** A big moment to photograph: the game as it is when it begins, with different lands. */
export interface SceneStart {
  starts: Readonly<Record<string, () => SimState>>;
  /** How long it lasts, and how far apart the pictures of a strip are. */
  seconds: number;
  every: number;
}

/** Plays until the belt stands. */
function arrived(start: SimState): SimState {
  const sim = new Simulation(structuredClone(start));
  if (!hasArrived(sim.state)) {
    sim.dispatch({ type: 'stop' });
    while (!hasArrived(sim.state)) sim.step();
  }
  return structuredClone(sim.state) as SimState;
}

/** The moment after the cut. */
function cut(start: SimState): SimState {
  const sim = new Simulation(arrived(start));
  const done = sim.dispatch({ type: 'cut' });
  if (!done.ok) throw new Error(`The strip could not be cut: ${done.reason}`);
  return structuredClone(sim.state) as SimState;
}

/** The least that a player can arrive with: two machines, one carriage, and bare hills almost everywhere. */
function poor(): SimState {
  const machines: Placed[] = [
    { kind: 'crimper', run: 'stage', bay: 0, pegs: '10000000' },
    { kind: 'flocker', run: 'stage', bay: 1, pegs: '11000000' },
  ];
  const layout: Layout = { phase: 'loop', sectionsPerMinute: 16, stationParts: 6, machines, levels: { gearing: 1, boiler: 1 } };
  const sim = new Simulation(stateWith(layout));
  sim.fastForward(150 * TICKS_PER_SECOND);
  return structuredClone(sim.state) as SimState;
}

export const sceneStarts: Readonly<Record<string, SceneStart>> = {
  silence: {
    starts: { rich: () => arrived(scenarios['arrival']!.start), poor: () => arrived(poor()) },
    seconds: 22,
    every: 1,
  },
  ending: {
    starts: { rich: () => cut(scenarios['arrival']!.start), poor: () => cut(poor()) },
    seconds: 100,
    every: 2,
  },
};
