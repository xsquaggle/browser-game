import { expect, it } from 'vitest';
import { isIdleSpot, stateWith } from './index.ts';
import type { Layout, SimState } from './index.ts';

/** Machines as "kind run bay", all with every peg in. */
function works(phase: Layout['phase'], machines: string[], sectionsPerMinute = 16): SimState {
  return stateWith({
    phase, sectionsPerMinute, levels: { boiler: 5, gearing: 3 },
    machines: machines.map((text) => {
      const [kind, run, bay] = text.split(' ') as [string, string, string];
      return { kind, run, bay: Number(bay) };
    }),
  });
}

/** The bays of a run that would be no use. */
function idle(state: SimState, kind: string, run = 'stage', leaveOut?: number): number[] {
  const bays = run === 'stage' ? 4 : 10;
  return Array.from({ length: bays }, (_, bay) => bay).filter((bay) => isIdleSpot(state, kind, { strip: 'near', run, bay }, leaveOut));
}

it('sends whatever needs grass behind the Flocker', () => {
  const state = works('stage', ['crimper stage 0', 'flocker stage 1']);
  for (const kind of ['shepherd', 'planter', 'village-press']) expect(idle(state, kind)).toEqual([0, 1]);
  expect(idle(works('stage', []), 'planter')).toEqual([0, 1, 2, 3]);
  // A second Crimper presses the grass away again.
  expect(idle(works('stage', ['flocker stage 0', 'crimper stage 2']), 'shepherd')).toEqual([0, 3]);
});

it('sends the Flocker behind the Crimper, unless something is planted in between', () => {
  expect(idle(works('stage', ['crimper stage 2']), 'flocker')).toEqual([0, 1]);
  expect(idle(works('undercroft', ['planter floor 4', 'crimper stage 2']), 'flocker', 'floor')).toEqual([4, 5, 6, 7, 8, 9]);
});

it('sees no use for a second Flocker where the first keeps up', () => {
  const machines = ['crimper stage 0', 'flocker stage 1'];
  expect(idle(works('stage', machines), 'flocker')).toEqual([2, 3]);
  expect(idle(works('stage', machines, 24), 'flocker')).toEqual([]);
});

it('counts what comes round again on the loop', () => {
  const state = works('loop', ['flocker floor 5']);
  // Only the bay of the Flocker itself.
  expect(idle(state, 'planter', 'floor')).toEqual([5]);
  expect(idle(state, 'shaker', 'return')).toHaveLength(10);
  state.strips[0]!.land.house[200] = 1;
  expect(idle(state, 'shaker', 'return')).toEqual([]);
  const mown = works('loop', []);
  expect(idle(mown, 'planter')).toHaveLength(4);
  mown.strips[0]!.land.grass.fill(1);
  expect(idle(mown, 'planter')).toEqual([]);
});

it('wants the Weather Loft on the stage, from where the snow reaches the window', () => {
  const state = works('loop', ['flocker floor 0']);
  expect(idle(state, 'weather-loft', 'floor')).toHaveLength(10);
  expect(idle(state, 'weather-loft')).toEqual([]);
});

it('forgets the machine that is being moved', () => {
  const state = works('stage', ['flocker stage 0', 'crimper stage 1']);
  expect(idle(state, 'flocker')).toEqual([0, 1]);
  expect(idle(state, 'flocker', 'stage', 1)).toEqual([0]);
  expect(isIdleSpot(state, 'flocker', { strip: 'near', run: 'floor', bay: 0 })).toBe(true);
});
