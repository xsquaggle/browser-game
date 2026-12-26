import { beforeEach, describe, expect, it } from 'vitest';
import type { MachineBeat, Outcome } from '../sim/index.ts';
import { MAIN, bayPlace, cellCount } from '../sim/index.ts';
import { PretendFactory } from './bench/pretend-factory.ts';
import type { PretendMachine } from './bench/pretend-factory.ts';
import { fittingSounds } from './catalogue.ts';
import { Fittings } from './fittings.ts';

describe('fittings', () => {
  let fittings: Fittings;
  beforeEach(() => void (fittings = new Fittings()));

  const works = (...machines: Partial<PretendMachine>[]) =>
    new PretendFactory({ machines: machines.map((machine) => ({ kind: 'planter', pace: 1, pegs: [true], ...machine })) }).state;
  const beat = (outcome: Outcome): MachineBeat => ({
    type: 'machine-beat', outcome, took: outcome === 'struck', machineId: 1, kind: 'planter', strip: MAIN, run: 'stage', bay: 0, place: 0, step: 1,
  });

  it('clacks only when the signal arm moves, and softer when it rises', () => {
    const state = works({ fitting: 'feeler' });
    const gains = (['held', 'held', 'struck', 'busy', 'spared', 'off', 'held', 'struck'] as const).map((outcome) => fittings.beat(beat(outcome), state)?.gain ?? 0);
    expect(gains.map((gain) => gain > 0)).toEqual([false, false, true, false, false, true, false, true]);
    expect(gains[5]).toBeLessThan(gains[2]!);
  });

  it('knocks only after a strike', () => {
    const state = works({ fitting: 'mallet' });
    expect(fittings.beat(beat('struck'), state)?.cells).toBe(0.5);
    for (const outcome of ['busy', 'off', 'spared'] as const) expect(fittings.beat(beat(outcome), state)).toBeUndefined();
  });

  it('pads the blows of a Shaker, and of nobody else', () => {
    const state = works({ kind: 'shaker', fitting: 'felt' }, { fitting: 'mallet' }, {});
    expect(state.machines.map(({ id }) => fittings.replaces(id, state)?.recording)).toEqual(['felt', undefined, undefined]);
  });

  it('knows what a plough has pushed off, and what a Shaker', () => {
    const state = works({ kind: 'crimper', fitting: 'plough' }, { kind: 'shaker' });
    const { path } = state.strips[0]!;
    const fell = (place: number, cause: 'shaken' | 'unset' = 'shaken') =>
      fittings.shover({ type: 'thing-fell', thing: 'tree', cause, strip: MAIN, place, onto: 'pit', at: 0 }, state)?.machine.id;
    const [plough, shaker] = [0, 1].map((bay) => bayPlace(path, 'stage', bay)!);
    const blade = plough! - fittingSounds.get('plough')!.cellsAhead!;
    expect([fell(blade), fell(plough!), fell(shaker!), fell(blade, 'unset')]).toEqual([1, undefined, undefined, undefined]);
  });

  it('finds a plough whose blade reaches back over the seam of the loop', () => {
    const { state } = new PretendFactory({ undercroft: true, spliced: true, machines: [{ kind: 'crimper', pace: 1, pegs: [true], fitting: 'plough' }] });
    const strip = state.strips[0]!;
    const blade = bayPlace(strip.path, 'stage', 0)! - fittingSounds.get('plough')!.cellsAhead!;
    expect(blade).toBeLessThan(0);
    for (const place of [blade, blade + cellCount(strip)]) {
      expect(fittings.shover({ type: 'thing-fell', thing: 'tree', cause: 'shaken', strip: MAIN, place, onto: 'pit', at: 0 }, state)?.machine.id).toBe(1);
    }
  });

  it('lets a plough come down once where pegs begin', () => {
    const factory = new PretendFactory({ speed: 60, machines: [{ kind: 'crimper', pace: 1, pegs: [true, true, false, false, true, false, false, false], fitting: 'plough' }] });
    let knocks = 0;
    // Three rounds of eight pegs, a section a second, in frames so slow that several cells pass in one.
    for (let frame = 0; frame < 24 * 4; frame++) {
      const { events } = factory.advance(1 / 4);
      for (const event of events) if (event.type === 'machine-beat' && fittings.beat(event, factory.state)) knocks++;
    }
    expect(knocks).toBe(6);
  });

  it('adds nothing to a machine that carries nothing', () => {
    expect(fittings.beat(beat('struck'), works({}))).toBeUndefined();
  });
});
