import { describe, expect, it } from 'vitest';
import { Simulation, stateWith } from '../sim/index.ts';
import type { Layout, SimState } from '../sim/index.ts';
import { foundParts } from './found-parts.ts';
import type { FoundPart } from './found-parts.ts';

const works: Layout = {
  phase: 'loop',
  sectionsPerMinute: 24,
  levels: { gearing: 2, boiler: 4 },
  machines: [
    { kind: 'crimper', run: 'floor', bay: 0, pegs: '10101100' },
    { kind: 'flocker', run: 'floor', bay: 1 },
    { kind: 'flocker', run: 'floor', bay: 2 },
    { kind: 'planter', run: 'floor', bay: 4, pegs: '11111111' },
  ],
};

/** What the Company would mention while these works run, with plenty of money from `richAt` seconds on. */
function mentioned(layout: Layout, unlocked: string[], seconds: number, richAt = 0): FoundPart[] {
  const state = stateWith(layout) as SimState;
  state.unlocked = [...new Set([...state.unlocked.filter((id) => id !== 'mountain-strip' && id !== 'weather-loft'), ...unlocked])];
  const sim = new Simulation(state);
  const read: FoundPart[] = [];
  for (let tick = 0; tick < seconds * 20; tick++) {
    (sim.state as SimState).money = tick < richAt * 20 ? 0 : 1e5;
    sim.step();
    read.push(...foundParts(sim.state, sim.takeEvents(), read));
  }
  return read;
}

describe('parts that the Company finds', () => {
  it('waits until the first part can be paid for', () => {
    expect(mentioned(works, [], 20, 30)).toEqual([]);
    expect(mentioned(works, [], 40, 30)).toEqual(['fittings']);
  });

  it('has feelers once the mountains have come', () => {
    expect(mentioned(works, ['mountain-strip'], 5)).toEqual(['fittings', 'feeler']);
  });

  it('thinks of a plough when old land keeps a Crimper from its work', () => {
    expect(mentioned(works, ['weather-loft'], 5)).not.toContain('plough');
    expect(mentioned(works, ['weather-loft'], 400)).toContain('plough');
    expect(mentioned(works, [], 400)).not.toContain('plough');
  });

  it('thinks of a mallet when something falls that had not set', () => {
    const late: Layout = { ...works, machines: [...works.machines.slice(0, 3), { kind: 'planter', run: 'floor', bay: 8 }] };
    expect(mentioned(late, [], 400)).toContain('mallet');
    expect(mentioned(works, [], 400)).not.toContain('mallet');
  });

  it('thinks of felt when a Shaker beats the grass off with the trees', () => {
    const shaken: Layout = { ...works, machines: [...works.machines, { kind: 'shaker', run: 'ceiling', bay: 3 }] };
    expect(mentioned(shaken, [], 400)).toContain('felt');
    expect(mentioned(works, [], 400)).not.toContain('felt');
  });

  it('says nothing of a part that is in use', () => {
    const fitted: Layout = { ...works, machines: works.machines.map((machine) => (machine.kind === 'crimper' ? { ...machine, fitting: 'plough' } : machine)) };
    expect(mentioned(fitted, ['weather-loft'], 400)).not.toContain('plough');
  });
});
