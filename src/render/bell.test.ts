import { describe, expect, it } from 'vitest';
import { tuning } from '../content/tuning.ts';
import { mainStrip, rollShare, stateWith } from '../sim/index.ts';
import type { SimEvent } from '../sim/index.ts';
import { Bell } from './bell.ts';

const FRAME = 1 / 60;

/** A bell in a works whose roll has this much left, and what is heard while it runs on. */
function bellAt(share: number) {
  const state = stateWith({ phase: 'stage', sectionsPerMinute: 20, machines: [] });
  const main = mainStrip(state);
  main.roll = Math.round((main.roll * share) / rollShare(state));
  main.moved = 1;
  const bell = new Bell();
  let now = 0;
  const run = (seconds: number, events: readonly SimEvent[] = []) => {
    let since = Infinity;
    for (let i = 0; i < Math.round(seconds / FRAME); i++) since = bell.sync(state, i === 0 ? events : [], (now += FRAME));
    return { since, heard: bell.takeCues() };
  };
  return { main, run };
}

describe('the bell on the roll', () => {
  const [first, last] = tuning.belt.rollWarningShares;

  it('says nothing while there is paper enough', () => {
    expect(bellAt(1).run(10)).toEqual({ since: Infinity, heard: [] });
    expect(bellAt(first - 0.01).run(10).heard).toEqual([]);
  });

  it('rings one round at a warning', () => {
    const { run } = bellAt(first);
    const { since, heard } = run(2, [{ type: 'roll-low', warning: 1 }]);
    expect(heard).toEqual(['warning']);
    expect(since).toBeCloseTo(2 - FRAME);
    expect(run(10).heard).toEqual([]);
  });

  it('does not stop once the strip is about to run out, also after a save was loaded', () => {
    expect(bellAt(last).run(9).heard).toEqual(['alarm', 'alarm', 'alarm']);
    expect(bellAt(last).run(9, [{ type: 'roll-low', warning: 2 }]).heard).toEqual(['warning', 'alarm', 'alarm']);
  });

  it('is quiet while the strip stands still', () => {
    const { main, run } = bellAt(last);
    main.moved = 0;
    expect(run(10).heard).toEqual([]);
  });

  it('has nothing to say about a loop', () => {
    const { main, run } = bellAt(last);
    main.joined = true;
    expect(run(10).heard).toEqual([]);
  });
});
