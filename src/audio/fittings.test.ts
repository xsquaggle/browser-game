import { beforeEach, describe, expect, it } from 'vitest';
import type { MachineBeat, Outcome } from '../sim/index.ts';
import { MAIN } from '../sim/index.ts';
import { PretendFactory } from './bench/pretend-factory.ts';
import type { PretendMachine } from './bench/pretend-factory.ts';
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

  it('adds nothing to a machine that carries nothing', () => {
    expect(fittings.beat(beat('struck'), works({}))).toBeUndefined();
    expect(fittings.turning(works({}, { fitting: 'mallet', charge: 9 }))).toBeUndefined();
  });

  it('hears a flywheel louder and faster, the more it has saved up', () => {
    const turning = (...charges: number[]) => fittings.turning(works(...charges.map((charge) => ({ fitting: 'flywheel', charge }))));
    expect(turning(0)).toBeUndefined();
    expect(turning(48)!.full).toBe(1);
    expect(turning(12)!.full).toBe(0.25);
    expect(turning(12)!.level).toBeLessThan(turning(48)!.level);
    // A hall full of them must not drown the rest.
    expect(turning(...Array.from({ length: 40 }, () => 48))!.level).toBeLessThan(turning(48)!.level * 2);
    // Those that stand still do not slow the others down.
    expect(turning(48, 0)!.full).toBe(1);
  });
});
