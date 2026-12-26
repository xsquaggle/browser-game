import { expect, it } from 'vitest';
import { Simulation, TICKS_PER_SECOND, bayFault, holdsInTime, isIdleSpot, mainStrip, stateWith } from './index.ts';
import type { Layout, SimState } from './index.ts';

/** Machines as "kind run bay", all with every peg in. */
function works(phase: Layout['phase'], machines: string[], sectionsPerMinute = 16): SimState {
  return stateWith({
    phase, sectionsPerMinute, levels: { boiler: 4, gearing: 3 },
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
  const mown = works('loop', []);
  expect(idle(mown, 'planter')).toHaveLength(4);
  mown.strips[0]!.land.grass.fill(1);
  expect(idle(mown, 'planter')).toEqual([]);
});

it('sends the Shaker where there is something to take off, and the Flocker behind it', () => {
  const bare = works('loop', []);
  expect(idle(bare, 'shaker', 'return')).toHaveLength(10);
  bare.strips[0]!.land.ground[200] = 1;
  expect(idle(bare, 'shaker', 'return')).toEqual([]);
  expect(idle(works('loop', ['flocker floor 5']), 'shaker', 'return')).toEqual([]);

  const state = works('loop', ['flocker floor 0', 'shaker ceiling 5']);
  expect(idle(state, 'planter')).toEqual([0, 1, 2, 3]);
  expect(idle(state, 'flocker')).toEqual([]);
  // With a peg out, it leaves some grass to plant on.
  state.machines[1]!.pegs[0] = false;
  expect(idle(state, 'planter')).toEqual([]);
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

const spot = (run: string, bay: number, strip = 'near') => ({ strip, run, bay });

it('knows what becomes of things that have not set in time', () => {
  const at = (sectionsPerMinute: number, phase: Layout['phase'] = 'undercroft') => works(phase, [], sectionsPerMinute);
  // From the last bay of the floor it is two and a half sections to where the land turns over.
  expect([5, 9].map((bay) => holdsInTime(at(20), 'planter', spot('floor', bay)))).toEqual(['holds', 'falls']);
  expect(holdsInTime(at(20), 'planter', spot('floor', 9), 'mallet')).toBe('holds');
  expect(holdsInTime(at(36), 'planter', spot('stage', 3))).toBe('sways');
  expect(holdsInTime(at(36), 'planter', spot('stage', 3), 'mallet')).toBe('holds');
  expect(holdsInTime(at(10), 'planter', spot('stage', 3))).toBe('holds');
  // The mountains go more slowly.
  expect([spot('stage', 3), spot('stage', 3, 'far')].map((place) => holdsInTime(at(36), 'planter', place))).toEqual(['sways', 'holds']);
  // A Crimper stands nothing on the land, and before the splice there is no return run.
  expect(holdsInTime(at(54), 'crimper', spot('floor', 9))).toBeNull();
  expect(holdsInTime(at(54), 'planter', spot('return', 3))).toBeNull();
});

it('says of every bay what then really happens there', () => {
  const answers = new Set<string>();
  for (const phase of ['undercroft', 'loop'] as const) {
    for (const [kind, thing, covers] of [['planter', 'tree', 'trees'], ['village-press', 'house', 'houses'], ['shepherd', 'sheep', 'sheep']] as const) {
      for (const [run, bay] of [['floor', 0], ['floor', 6], ['floor', 9], ['stage', 0], ['stage', 3]] as const) {
        for (const sectionsPerMinute of [11, 23, 37, 53]) {
          for (const fitting of [null, 'mallet']) {
            const state = works(phase, [`${kind} ${run} ${bay}`], sectionsPerMinute);
            const main = mainStrip(state);
            expect(bayFault(main.path, run, bay)).toBeNull();
            main.land.grass.fill(1);
            if (phase === 'loop') state.night = 7;
            state.machines[0]!.fitting = fitting;
            const sim = new Simulation(state);
            let [left, happens] = [Infinity, 'holds'];
            while (left > 0 && happens === 'holds') {
              sim.step();
              left -= 1;
              for (const event of sim.takeEvents()) {
                // Long enough for the first of them to set.
                if (event.type === 'machine-beat' && event.took && left === Infinity) left = 20 * TICKS_PER_SECOND;
                if (event.type === 'thing-fell' && event.thing === thing) happens = 'falls';
                if ((event.type === 'section-seen' || event.type === 'night-seen') && event.sways[covers] > 0) happens = 'sways';
              }
            }
            answers.add(happens);
            expect([kind, run, bay, sectionsPerMinute, fitting, holdsInTime(state, kind, spot(run, bay), fitting)])
              .toEqual([kind, run, bay, sectionsPerMinute, fitting, happens]);
          }
        }
      }
    }
  }
  expect(answers).toEqual(new Set(['holds', 'falls', 'sways']));
});
