import { InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { getModel } from '../models/registry.ts';
import { MAIN, Simulation, mainStrip, nextUnlock, stateWith } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { Builder } from './builder.ts';
import { World } from './world.ts';

const FRAME = 1 / 60;
const EYE = { x: 0, y: 30, z: 40 };

/** The works, with somebody who puts machines into them, and every sound with the second at which it is due. */
function worksWith(state: SimState) {
  const simulation = new Simulation(state);
  const world = new World();
  const builder = new Builder({ dispatch: (command) => simulation.dispatch(command), check: (command) => simulation.check(command) });
  const run = (seconds: number) => {
    const heard: [string, number][] = [];
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      world.sync(simulation.state, 1, EYE, 0, builder, FRAME, simulation.takeEvents());
      for (const cue of world.takeCues()) heard.push([cue, i * FRAME]);
    }
    return heard;
  };
  run(1);
  return { simulation, run };
}

/** When each machine is heard to land. */
const thuds = (heard: [string, number][]) => heard.filter(([cue]) => cue === 'place').map(([, second]) => second);

describe('a machine that lands', () => {
  const works = () => worksWith(stateWith({
    phase: 'undercroft', sectionsPerMinute: 20,
    machines: [{ kind: 'crimper', run: 'stage', bay: 0 }, { kind: 'crimper', run: 'stage', bay: 1 }, { kind: 'flocker', run: 'floor', bay: 2 }],
  }));

  it('is heard when it touches the strip: at once where it drops in, later where the crane brings it', () => {
    const { simulation, run } = works();
    const flocker = simulation.state.machines.find(({ kind }) => kind === 'flocker')!;
    const land = (to: string, bay: number) => {
      expect(simulation.dispatch({ type: 'move', machineId: flocker.id, strip: MAIN, run: to, bay }).ok).toBe(true);
      const [first, ...more] = thuds(run(3));
      expect(more).toEqual([]);
      return first;
    };
    expect(land('floor', 4)).toBeCloseTo(0.16, 1);
    expect(land('stage', 3)).toBeCloseTo(0.34, 1);
  });

  it('makes one sound with the machine that it changes places with', () => {
    const { simulation, run } = works();
    const [a, b] = simulation.state.machines;
    expect(simulation.dispatch({ type: 'move', machineId: a!.id, strip: MAIN, run: b!.run, bay: b!.bay }).ok).toBe(true);
    expect(thuds(run(3))).toHaveLength(1);
  });

  it('is not heard for machines that come with a loaded game', () => {
    expect(thuds(works().run(2))).toEqual([]);
  });
});

describe('a command that lays the land along another path', () => {
  const works = (phase: 'stage' | 'undercroft') => {
    const state = stateWith({ phase, sectionsPerMinute: 16, machines: [{ kind: 'planter', run: 'stage', bay: 3 }] });
    state.money = 1e6;
    return state;
  };

  it('is drawn at once, although no tick has passed: the splice', () => {
    const state = works('undercroft');
    mainStrip(state).roll = 1;
    const { simulation, run } = worksWith(state);
    expect(simulation.dispatch({ type: 'splice' }).ok).toBe(true);
    expect(mainStrip(simulation.state).joined).toBe(true);
    expect(() => run(FRAME)).not.toThrow();
  });

  it('is drawn at once, although no tick has passed: the Undercroft', () => {
    const { simulation, run } = worksWith(works('stage'));
    const { path } = mainStrip(simulation.state);
    while (mainStrip(simulation.state).path === path) {
      expect(simulation.dispatch({ type: 'unlock', id: nextUnlock(simulation.state)!.id }).ok).toBe(true);
    }
    expect(() => run(FRAME)).not.toThrow();
  });
});

describe('a stage that is cleared for the train', () => {
  it('has no fittings any more, and the other runs keep theirs', () => {
    const simulation = new Simulation(stateWith({
      phase: 'loop', sectionsPerMinute: 20,
      machines: [{ kind: 'crimper', run: 'stage', bay: 0, fitting: 'plough' }, { kind: 'crimper', run: 'floor', bay: 2, fitting: 'plough' }],
    }));
    const world = new World();
    const builder = new Builder({ dispatch: (command) => simulation.dispatch(command), check: (command) => simulation.check(command) });
    const blade = (getModel('plough').parts.find(({ name }) => name === 'blade')!).geometry;
    const blades = (cleared: boolean) => {
      for (let i = 0; i < 2; i++) world.sync(simulation.state, 1, EYE, 0, builder, FRAME, [], { cleared });
      let count = 0;
      world.stage.content.traverseVisible((object) => {
        if (object instanceof InstancedMesh && object.geometry.getAttribute('position') === blade.getAttribute('position')) count += object.count;
      });
      return count;
    };
    expect(blades(false)).toBe(2);
    expect(blades(true)).toBe(1);
  });
});
