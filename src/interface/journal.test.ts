import { describe, expect, it } from 'vitest';
import { PEGS, Simulation, stateWith } from '../sim/index.ts';
import type { Layout, SimState } from '../sim/index.ts';
import { Journal, bestWithin, scenes } from './journal.ts';

function play(layout: Layout, seconds: number) {
  const simulation = new Simulation(stateWith(layout));
  const journal = new Journal();
  journal.update(simulation.state, []);
  for (let tick = 0; tick < seconds * 20; tick++) {
    simulation.step();
    journal.update(simulation.state, simulation.takeEvents());
  }
  return { simulation, journal };
}

const crimper = { kind: 'crimper', run: 'stage', bay: 0, pegs: '11010010' };
const flocker = { kind: 'flocker', run: 'stage', bay: 1 };

describe('Journal', () => {
  it('prints each section in the column of its peg', () => {
    const { journal } = play({ phase: 'stage', sectionsPerMinute: 12, machines: [crimper, flocker] }, 180);
    const shown = journal.tickets.map((ticket) => (ticket!.scene === 'scene-downs' ? '1' : '0')).join('');
    expect(shown).toBe(crimper.pegs);
  });

  it('adds up what was paid and what was lost', () => {
    const { simulation, journal } = play({ phase: 'stage', sectionsPerMinute: 12, machines: [crimper, flocker] }, 240);
    const earned = simulation.state.recentFares.reduce((sum, fare) => sum + fare, 0);
    expect(journal.rate(simulation.state) / earned).toBeCloseTo(1, 0);
    expect(journal.losses(simulation.state)[0]!.cause).toBe('repeat');
    for (const ticket of journal.tickets) expect(ticket!.seen).toBe(false);
  });

  it('knows a machine that cannot keep up', () => {
    const planter = { kind: 'planter', run: 'stage', bay: 2 };
    const { simulation, journal } = play({ phase: 'stage', sectionsPerMinute: 30, machines: [flocker, planter] }, 90);
    const marks = journal.marksOf(simulation.state.machines[1]!.id);
    expect(marks).toHaveLength(PEGS);
    expect(marks.some((mark) => mark!.busy > 0)).toBe(true);
    expect(journal.losses(simulation.state).map(({ cause }) => cause)).toContain('thin-trees');
  });

  it('brings the tickets back after loading', () => {
    const { simulation, journal } = play({ phase: 'stage', sectionsPerMinute: 12, machines: [crimper, flocker] }, 180);
    const loaded = new Simulation(structuredClone(simulation.state) as SimState);
    const again = new Journal();
    again.update(loaded.state, []);
    const known = again.tickets.filter((ticket) => ticket !== null);
    expect(known.length).toBeGreaterThan(5);
    for (const [column, ticket] of again.tickets.entries()) if (ticket) expect(ticket.sight).toBe(journal.tickets[column]!.sight);
  });
});

it('finds the best scene inside a muddle', () => {
  const muddle = ['grass', 'hill', 'trees', 'houses'] as const;
  const within = scenes.filter(({ shows }) => shows.every((part) => (muddle as readonly string[]).includes(part)));
  expect(within).toContainEqual(expect.objectContaining({ id: bestWithin(muddle)?.id }));
  expect(bestWithin(muddle)?.fare).toBe(Math.max(...within.map(({ fare }) => fare)));
  expect(bestWithin(['grass'])?.id).toBe('scene-meadow');
});
