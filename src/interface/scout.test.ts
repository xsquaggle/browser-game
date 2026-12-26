import { describe, expect, it } from 'vitest';
import { Simulation, stateWith } from '../sim/index.ts';
import type { Layout } from '../sim/index.ts';
import { Scout } from './scout.ts';

/** The Crimper meets old scenery on its second lap, so a plough would help it. The Planters have what they need. */
const works: Layout = {
  phase: 'loop',
  sectionsPerMinute: 36,
  levels: { gearing: 2, boiler: 4, carriage: 2 },
  machines: [
    { kind: 'crimper', run: 'floor', bay: 1, pegs: '11001010' },
    { kind: 'flocker', run: 'floor', bay: 2 },
    { kind: 'flocker', run: 'floor', bay: 3 },
    { kind: 'planter', run: 'floor', bay: 5, pegs: '10110101', fitting: 'mallet' },
    { kind: 'village-press', run: 'floor', bay: 6, pegs: '01000010' },
    { kind: 'flocker', run: 'stage', bay: 1 },
    { kind: 'planter', run: 'stage', bay: 2, pegs: '11010110', fitting: 'mallet' },
    { kind: 'weather-loft', run: 'stage', bay: 3, pegs: '00001100' },
    { kind: 'shaker', run: 'return', bay: 2, pegs: '10010001' },
  ],
};

function worksWith(money: number, layout = works): Simulation {
  const state = stateWith(layout);
  const sim = new Simulation(state);
  sim.fastForward(60 * 20);
  state.money = money;
  return sim;
}

/** Looks around until something is found, or a round is long over. Every call looks at one machine, or at one shaft. */
function look(scout: Scout, sim: Simulation): Scout['find'] {
  for (let i = 0; i < 20 && !scout.find; i++) scout.update(sim.state, Infinity);
  return scout.find;
}

describe('looking for the place where a part would help the most', () => {
  it('finds it, with what it would bring', () => {
    const sim = worksWith(5_000);
    const find = look(new Scout(), sim)!;
    expect(sim.state.machines.find(({ id }) => id === find.place)?.kind).toBe('crimper');
    expect(find.part).toBe('plough');
    expect(find.gain).toBeGreaterThan(50);
  });

  it('says nothing about a part that nobody could pay for', () => {
    expect(look(new Scout(), worksWith(0))).toBeNull();
  });

  it('finds a shaft that should go fast', () => {
    // One Planter for everything, at a speed that it cannot keep up with.
    const machines = works.machines!.slice(0, 4).map((machine) => (machine.kind === 'planter' ? { ...machine, pegs: '11111111' } : machine));
    const find = look(new Scout(), worksWith(0, { ...works, phase: 'undercroft', machines, levels: { ...works.levels, shafts: 1 } }));
    expect(find).toMatchObject({ place: 'floor', part: null });
  });

  it('stops pointing once the part is on, or in another game', () => {
    const sim = worksWith(5_000);
    const scout = new Scout();
    const { place } = look(scout, sim)!;
    const before = structuredClone(sim.state);
    expect(sim.dispatch({ type: 'fit', machineId: place as number, id: 'plough' }).ok).toBe(true);
    scout.update(sim.state);
    expect(scout.find).toBeNull();

    const other = new Scout();
    const later = new Simulation(before as ConstructorParameters<typeof Simulation>[0] & object);
    later.fastForward(1);
    expect(look(other, later)).not.toBeNull();
    other.update(worksWith(5_000).state);
    expect(other.find).toBeNull();
  });
});
