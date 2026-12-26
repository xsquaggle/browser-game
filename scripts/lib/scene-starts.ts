import { CELLS_PER_SECTION, MAIN, Simulation, TICKS_PER_SECOND, hasArrived, nextUnlock, rollCells, stateWith } from '../../src/sim/index.ts';
import type { Command, Layout, Placed, SimState } from '../../src/sim/index.ts';
import { scenarios } from './scenarios.ts';

/** A big moment to photograph: the game as it is when it begins, with different lands. */
export interface SceneStart {
  starts: Readonly<Record<string, () => SimState>>;
  /** What sets it off, if the game is not in the middle of it already. */
  begins?: Command;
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

/** Before the splice, also for a player who has not opened the Undercroft, with the roll run down to its core or, if the lever is pulled early, with a tenth of it left. */
function beforeSplice(layout: Partial<Pick<Layout, 'phase'>> & Omit<Layout, 'phase'>, early = false): SimState {
  const sim = new Simulation(stateWith({ phase: 'undercroft', ...layout }));
  sim.fastForward(200 * TICKS_PER_SECOND);
  const state = structuredClone(sim.state) as SimState;
  state.strips[0]!.roll = early ? Math.round(rollCells(state) * 0.1) : 8 * CELLS_PER_SECTION + 2;
  const run = new Simulation(state);
  while (!early && run.state.strips[0]!.roll > 1) run.step();
  return structuredClone(run.state) as SimState;
}

const twoMachines: Omit<Layout, 'phase'> = {
  sectionsPerMinute: 16,
  levels: { gearing: 1, boiler: 1 },
  machines: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '10000000' }, { kind: 'flocker', run: 'stage', bay: 1, pegs: '11000000' }],
};

const manyMachines: Omit<Layout, 'phase'> = {
  sectionsPerMinute: 30,
  machines: [
    { kind: 'crimper', run: 'floor', bay: 1, pegs: '11001100' },
    { kind: 'flocker', run: 'floor', bay: 2 },
    { kind: 'flocker', run: 'floor', bay: 3 },
    { kind: 'village-press', run: 'floor', bay: 5, pegs: '00100010' },
    { kind: 'planter', run: 'floor', bay: 6, pegs: '11011101' },
    { kind: 'shepherd', run: 'stage', bay: 1, pegs: '10010000' },
  ],
  mountains: [{ kind: 'crimper', run: 'stage', bay: 0, pegs: '10110100' }, { kind: 'flocker', run: 'stage', bay: 1, pegs: '11011110' }],
};

/** With enough money for whatever is to arrive. */
function buying(layout: Layout): SimState {
  const sim = new Simulation(stateWith(layout));
  sim.fastForward(120 * TICKS_PER_SECOND);
  const state = structuredClone(sim.state) as SimState;
  state.money = 1e5;
  return state;
}

/** After the splice, with so many parts of the station built, the last of them so many seconds ago. */
function building(layout: Omit<Layout, 'phase'>, stationParts: number, seconds: number): SimState {
  const sim = new Simulation(stateWith({ ...layout, phase: 'loop', stationParts }));
  sim.fastForward(seconds * TICKS_PER_SECOND);
  const state = structuredClone(sim.state) as SimState;
  state.money = 1e6;
  return state;
}

/** The same, with the mountains next on sale. A layout with an Undercroft has them already, so this one is bought. */
function beforeMountains({ machines = [], ...layout }: Omit<Layout, 'phase'>): SimState {
  const sim = new Simulation(stateWith({ ...layout, phase: 'stage', machines: machines.filter(({ run }) => run === 'stage') }));
  const state = sim.state as SimState;
  const issue = (command: Command) => {
    state.money = 1e6;
    const done = sim.dispatch(command);
    if (!done.ok) throw new Error(`${command.type}: ${done.reason}`);
  };
  for (let next = nextUnlock(state); next && next.id !== 'mountain-strip'; next = nextUnlock(state)) issue({ type: 'unlock', id: next.id });
  for (const { kind, run, bay } of machines) if (run !== 'stage') issue({ type: 'place', kind, strip: MAIN, run, bay });
  sim.fastForward(120 * TICKS_PER_SECOND);
  state.money = 1e5;
  return structuredClone(state);
}

const fourMachines: Omit<Layout, 'phase'> = {
  sectionsPerMinute: 16,
  levels: { gearing: 1, boiler: 2 },
  machines: [
    { kind: 'crimper', run: 'stage', bay: 0, pegs: '11010010' },
    { kind: 'flocker', run: 'stage', bay: 1 },
    { kind: 'flocker', run: 'stage', bay: 2 },
    { kind: 'planter', run: 'stage', bay: 3, pegs: '10110110' },
  ],
};

export const sceneStarts: Readonly<Record<string, SceneStart>> = {
  splice: {
    starts: { rich: () => beforeSplice(manyMachines), poor: () => beforeSplice(twoMachines), early: () => beforeSplice(manyMachines, true), shut: () => beforeSplice({ ...twoMachines, phase: 'stage' }) },
    begins: { type: 'splice' },
    seconds: 16,
    every: 1,
  },
  undercroft: {
    starts: { rich: () => buying({ phase: 'stage', ...fourMachines }), poor: () => buying({ phase: 'stage', ...twoMachines }) },
    begins: { type: 'unlock', id: 'undercroft' },
    seconds: 9,
    every: 0.75,
  },
  // The third with a rich land, and the second with a poor one.
  carriage: {
    starts: {
      rich: () => buying({ phase: 'undercroft', sectionsPerMinute: 24, machines: manyMachines.machines!, levels: { gearing: 2, boiler: 2, carriage: 1 } }),
      poor: () => buying({ phase: 'stage', ...twoMachines }),
    },
    begins: { type: 'upgrade', id: 'carriage' },
    seconds: 5.5,
    every: 0.5,
  },
  mountains: {
    starts: { rich: () => beforeMountains({ sectionsPerMinute: 24, machines: manyMachines.machines! }), poor: () => beforeMountains(twoMachines) },
    begins: { type: 'unlock', id: 'mountain-strip' },
    seconds: 6,
    every: 0.4,
  },
  // The clock behind the train with a rich land, and the name board, upside down in the cellar, with a poor one.
  station: {
    starts: {
      rich: () => building(manyMachines, 5, 134),
      poor: () => building(twoMachines, 1, 86),
      ahead: () => building(manyMachines, 4, 123),
      wheel: () => building(manyMachines, 2, 87),
      tail: () => building(manyMachines, 3, 54),
    },
    begins: { type: 'build-station-part' },
    seconds: 6,
    every: 0.5,
  },
  // From Stop until the belt slows down.
  stop: {
    starts: { rich: () => building(manyMachines, 6, 134), poor: () => building(twoMachines, 6, 86) },
    begins: { type: 'stop' },
    seconds: 24,
    every: 1.5,
  },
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
