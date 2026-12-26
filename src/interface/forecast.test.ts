import { describe, expect, it } from 'vitest';
import { Simulation, stateWith } from '../sim/index.ts';
import type { Command, Layout, ReadonlyState } from '../sim/index.ts';
import { Forecast, Trial, spanOf } from './forecast.ts';
import type { Option } from './forecast.ts';
import { Journal } from './journal.ts';

const works: Layout = {
  phase: 'undercroft',
  sectionsPerMinute: 28,
  levels: { gearing: 2, boiler: 4, carriage: 2 },
  machines: [
    { kind: 'crimper', run: 'floor', bay: 0, pegs: '10101100' },
    { kind: 'flocker', run: 'floor', bay: 1 },
    { kind: 'flocker', run: 'floor', bay: 2 },
    { kind: 'planter', run: 'floor', bay: 5, pegs: '01100110' },
    { kind: 'shepherd', run: 'stage', bay: 1, pegs: '11001000' },
  ],
};

function worksAfter(seconds: number, layout = works): Simulation {
  const sim = new Simulation(stateWith(layout));
  sim.fastForward(seconds * 20);
  sim.dispatch({ type: 'remove', machineId: -1 });
  sim.takeEvents();
  return sim;
}

const machineOf = (state: ReadonlyState, kind: string) => state.machines.find((machine) => machine.kind === kind)!;
const forever = () => false;

describe('running the works ahead', () => {
  const cases: [string, Partial<Layout>][] = [['before the splice', {}], ['on the loop', { phase: 'loop' }], ['with the night carriage', { phase: 'loop', night: 5 }]];
  for (const [when, change] of cases) {
    it(`says what then really happens, ${when}`, () => {
      const sim = worksAfter(130, { ...works, ...change });
      const { id, ...place } = machineOf(sim.state, 'planter');
      const commands: Command[] = [{ type: 'fit', machineId: id, id: 'mallet' }];
      const span = spanOf(sim.state, [place]);
      const trial = new Trial(sim.state, commands, span);
      expect(trial.run(forever)).toBe(true);

      const rich = structuredClone(sim.state) as ConstructorParameters<typeof Simulation>[0] & object;
      rich.money = 1e6;
      const real = new Simulation(rich);
      const journal = new Journal();
      expect(real.dispatch(commands[0]!).ok).toBe(true);
      const end = real.state.strips[0]!.steps + span.ahead + span.judged;
      while (real.state.strips[0]!.steps < end) {
        real.step();
        journal.update(real.state, real.takeEvents());
      }
      expect(trial.outlook.tickets.map((ticket) => ticket?.paid)).toEqual(journal.tickets.map((ticket) => ticket?.paid));
      expect(trial.outlook.tickets.every((ticket) => ticket !== null)).toBe(true);
      expect(trial.outlook.nights.map((ticket) => ticket?.paid)).toEqual(journal.nights.map((ticket) => ticket?.paid));
      expect(trial.outlook.perMinute).toBeGreaterThan(journal.nightRate(real.state));
    });
  }

  it('leaves the real works alone', () => {
    const sim = worksAfter(60);
    const before = structuredClone(sim.state);
    const machine = machineOf(sim.state, 'planter');
    new Trial(sim.state, [{ type: 'fit', machineId: machine.id, id: 'mallet' }], spanOf(sim.state, [machine])).run(forever);
    expect(sim.state).toEqual(before);
  });
});

describe('comparing fittings', () => {
  const optionsFor = (machineId: number): Option[] => [
    { id: 'waiting', commands: [{ type: 'fit', machineId, id: 'feeler' }, { type: 'set-feeler', machineId, feels: 'taken' }] },
    { id: 'nothing', commands: [] },
  ];

  it('finds that a Planter earns nothing by waiting for trees that nobody planted', () => {
    // Slowly enough for its trees to hold.
    const { state } = worksAfter(130, { ...works, sectionsPerMinute: 14 });
    const machine = machineOf(state, 'planter');
    const forecast = new Forecast();
    forecast.update(state, 'planter', [machine], optionsFor(machine.id), null, Infinity);
    expect(forecast.of('waiting')!.gain).toBeLessThan(0);
    expect(forecast.of('nothing')!.gain).toBe(0);
    expect(forecast.of('nothing')!.tickets.every((ticket) => ticket!.change === 0)).toBe(true);
  });

  it('spreads its work, and keeps what it knew until it knows better', () => {
    const sim = worksAfter(130);
    const machine = machineOf(sim.state, 'planter');
    const forecast = new Forecast();
    const look = (milliseconds: number) => forecast.update(sim.state, 'planter', [machine], optionsFor(machine.id), 'nothing', milliseconds);
    look(0);
    expect(forecast.asItIs).toBeNull();
    look(Infinity);
    const known = forecast.of('waiting');
    expect(known).not.toBeNull();
    sim.dispatch({ type: 'set-speed', sectionsPerMinute: 20 });
    look(0);
    expect(forecast.of('waiting')).toBe(known);
    look(Infinity);
    expect(forecast.of('waiting')).not.toBe(known);
  });
});
