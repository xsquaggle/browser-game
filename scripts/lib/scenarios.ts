import { manifest } from '../../src/content/manifest.ts';
import { WHEEL_RADIUS } from '../../src/models/measures.ts';
import { CELLS_PER_SECTION, MAX_SECTIONS, Simulation, cellCount, createState, createStrip, testPath } from '../../src/sim/index.ts';
import type { Command, SimState } from '../../src/sim/index.ts';

/** A factory to photograph: a state to start from, commands to issue, then time to pass. */
export interface Scenario {
  start: SimState;
  commands: readonly Command[];
  seconds: number;
}

const machine = (bay: number, strip = 'near', run = 'stage'): Command => ({ type: 'place', kind: 'test-machine', strip, run, bay });

/** The shed as designed: four runs one above the other, and the mountains behind them. */
function wholeShed(): SimState {
  const state = createState();
  const wheel = (id: string, sections: number, turn: number) => ({ id, kind: 'wheel', sections, turn }) as const;
  const run = (id: string) => ({ id, kind: 'run', sections: 10 }) as const;
  const main = [
    run('floor'), wheel('inner', 4, 180), run('ceiling'), wheel('upper-left', 2, -180),
    run('stage'), wheel('great', 8, -180), run('return'), wheel('lower-left', 2, -180),
  ];
  const mountains = [run('stage'), wheel('great', 8, -180), run('return'), wheel('left', 8, -180)];
  const stage = 26;
  const floor = stage - 2 * WHEEL_RADIUS.small - 2 * WHEEL_RADIUS.inner;
  state.strips = [
    createStrip({ id: 'near', path: { x: -20, y: floor, z: 0, pieces: main }, speed: 8, roll: 0 }),
    createStrip({ id: 'far', path: { x: -20, y: stage, z: -8, pieces: mountains }, speed: 2, roll: 0 }),
  ];
  for (const strip of state.strips) strip.joined = true;
  return state;
}

/** The finished shed with a machine in every bay, and a tree, a house and a sheep on every cell. */
function fullShed(): SimState {
  const state = wholeShed();
  for (const { land } of state.strips) {
    for (let slot = 0; slot < land.seed.length; slot++) {
      land.seed[slot] = (slot * 7919) % 65536;
      land.ground[slot] = Math.round(50 + 50 * Math.sin((slot * Math.PI) / CELLS_PER_SECTION / 2));
      land.grass[slot] = land.tree[slot] = land.house[slot] = land.sheep[slot] = 1;
    }
  }
  const simulation = new Simulation(state);
  const kinds = manifest.filter((entry) => entry.kind === 'machine').map((entry) => entry.id);
  // PLACEHOLDER: something to place while the manifest is empty.
  if (kinds.length === 0) kinds.push('test-machine');
  let next = 0;
  for (const strip of state.strips) {
    for (const { id: run, kind, sections } of strip.path.pieces) {
      for (let bay = 0; kind === 'run' && bay < sections; bay++) {
        // The kinds take turns. Some fit only on some runs.
        const fits = kinds.findIndex((_, i) => {
          const name = kinds[(next + i) % kinds.length]!;
          return simulation.dispatch({ type: 'place', kind: name, strip: strip.id, run, bay }).ok;
        });
        next += fits + 1;
      }
    }
  }
  return structuredClone(simulation.state) as SimState;
}

/** Three strips of the greatest length and 6,000 trees, the size the budgets are for. */
function largest(): SimState {
  const state = createState();
  const sections = (MAX_SECTIONS - 2 * 4) / 2;
  state.strips = ['near', 'far', 'farther'].map((id, i) => {
    const strip = createStrip({ id, path: testPath(i * -8, sections), speed: 4 - i, roll: 0 });
    strip.joined = true;
    const cells = cellCount(strip);
    for (let slot = 0; slot < cells; slot++) {
      strip.land.seed[slot] = (slot * 7919 + i * 104729) % 65536;
      strip.land.ground[slot] = Math.round(50 + 50 * Math.sin((slot * Math.PI) / CELLS_PER_SECTION / 2));
      strip.land.grass[slot] = 1;
      strip.land.tree[slot] = slot < 6000 / 3 ? 1 : 0;
    }
    return strip;
  });
  return state;
}

/** PLACEHOLDER factories. Replace them with real ones once there are rules. */
export const scenarios: Readonly<Record<string, Scenario>> = {
  /** An open strip, partly planted. */
  small: { start: createState(), commands: [machine(1), machine(3), machine(5, 'far')], seconds: 55 },
  /** The same strip after the splice, with land coming round again. */
  loop: {
    start: createState(),
    commands: [machine(1), { type: 'splice', strip: 'near' }, { type: 'set-speed', strip: 'near', speed: 12 }],
    seconds: 60,
  },
  /** The size and shape that the finished game has. */
  whole: {
    start: wholeShed(),
    commands: [machine(1), machine(3), machine(2, 'near', 'floor'), machine(6, 'near', 'floor'), machine(4, 'near', 'ceiling')],
    seconds: 40,
  },
  /** The most that a player could ever fill it with. */
  full: { start: fullShed(), commands: [], seconds: 5 },
  /** More than that: the most the simulation allows. */
  large: { start: largest(), commands: Array.from({ length: 40 }, (_, i) => machine(28 + i)), seconds: 5 },
};
