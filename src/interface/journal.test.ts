import { describe, expect, it } from 'vitest';
import { PEGS, Simulation, stateWith } from '../sim/index.ts';
import type { Layout, SimState } from '../sim/index.ts';
import { Journal, bestWithin, reasonFor, scenes } from './journal.ts';
import type { Ticket } from './journal.ts';

function play(layout: Layout, seconds: number, change?: (state: SimState) => void) {
  const state = stateWith(layout);
  change?.(state);
  const simulation = new Simulation(state);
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

  it('remembers the best fares, and not that the first lap after the splice pays double', () => {
    const { simulation, journal } = play({ phase: 'loop', sectionsPerMinute: 20, machines: [crimper, flocker] }, 60, (state) => {
      state.splicedAt = state.strips[0]!.steps;
    });
    expect(journal.rate(simulation.state) / journal.best).toBeCloseTo(2, 0);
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

  describe('with the night carriage', () => {
    const meadows = { kind: 'flocker', run: 'floor', bay: 2 };
    const loop: Layout = { phase: 'loop', sectionsPerMinute: 12, machines: [{ ...crimper, run: 'floor' }, meadows], night: 4 };
    /** Hangs before the carriage and clears every other section. */
    const shaker = { kind: 'shaker', run: 'return', bay: 9, pegs: '10101010' };
    const LAPS = 2.5 * (58 / 12) * 60;

    it('keeps tickets of what they see there, and counts their fares', () => {
      const { simulation, journal } = play(loop, LAPS);
      const { state } = simulation;
      expect(journal.nights.every((ticket) => ticket?.time === 'night')).toBe(true);
      const paid = journal.nights.reduce((sum, ticket) => sum + ticket!.paid, 0) / PEGS;
      expect(journal.nightRate(state)).toBeCloseTo(paid * 12, 5);
      const byDay = journal.tickets.reduce((sum, ticket) => sum + ticket!.paid, 0) / PEGS;
      expect(journal.rate(state)).toBeCloseTo((paid + byDay) * 12, 5);
    });

    it('says that land which looks as it did by day pays less by night, and by night less by day', () => {
      const { simulation, journal } = play(loop, LAPS);
      for (const { seen, last, sight } of journal.nights as Ticket[]) {
        expect(seen).toBe(true);
        expect(last).toEqual({ sight, time: 'day' });
      }
      const causes = journal.losses(simulation.state).map(({ cause }) => cause);
      expect(causes).toContain('seen-by-day');
      expect(causes).toContain('seen-by-night');
      expect(causes).not.toContain('seen-last-lap');
      expect(reasonFor(journal.nights.find((ticket) => !ticket!.repeated)!)).toBe('seen-by-day');
    });

    it('shows both views of a place that changed on its way', () => {
      const { journal } = play({ ...loop, machines: [...loop.machines, shaker] }, LAPS);
      const changed = journal.nights.filter((ticket) => !ticket!.seen) as Ticket[];
      expect(changed.length).toBeGreaterThan(2);
      for (const { last, sight, lost } of changed) {
        expect(last!.sight).not.toBe(sight);
        expect(lost['seen-by-day']).toBeUndefined();
      }
      const again = journal.tickets.filter((ticket) => !ticket!.seen && !ticket!.repeated) as Ticket[];
      expect(again.length).toBeGreaterThan(0);
      for (const ticket of again) expect([ticket.last!.time, reasonFor(ticket)]).toEqual(['night', 'new-by-day']);
    });

    it('remembers the last lap as such until the carriage has seen it', () => {
      const { simulation, journal } = play({ ...loop, night: undefined! }, LAPS);
      expect(journal.nights.every((ticket) => ticket === null)).toBe(true);
      expect(journal.nightRate(simulation.state)).toBe(0);
      expect(journal.losses(simulation.state).map(({ cause }) => cause)).toContain('seen-last-lap');
    });

    it('brings their tickets back after loading', () => {
      const { simulation, journal } = play(loop, LAPS);
      const again = new Journal();
      again.update(simulation.state, []);
      const known = again.nights.filter((ticket) => ticket !== null);
      expect(known.length).toBeGreaterThan(5);
      for (const [column, ticket] of again.nights.entries()) if (ticket) expect(ticket.sight).toBe(journal.nights[column]!.sight);
    });
  });
});

it('finds the best scene inside a muddle', () => {
  const muddle = ['grass', 'hill', 'trees', 'houses'] as const;
  const within = scenes.filter(({ shows }) => shows.every((part) => (muddle as readonly string[]).includes(part)));
  expect(within).toContainEqual(expect.objectContaining({ id: bestWithin(muddle)?.id }));
  expect(bestWithin(muddle)?.fare).toBe(Math.max(...within.map(({ fare }) => fare)));
  expect(bestWithin(['grass'])?.id).toBe('scene-meadow');
});
