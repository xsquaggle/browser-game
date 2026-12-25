import { describe, expect, it } from 'vitest';
import { Simulation, mainStrip, nextUnlock, stateWith } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { Builder } from './builder.ts';
import { World } from './world.ts';

const FRAME = 1 / 60;
const EYE = { x: 0, y: 30, z: 40 };

/** The works, with somebody who gives orders in them. */
function worksWith(state: SimState) {
  const simulation = new Simulation(state);
  const world = new World();
  const builder = new Builder({ dispatch: (command) => simulation.dispatch(command), check: (command) => simulation.check(command) });
  const draw = () => world.sync(simulation.state, 1, EYE, 0, builder, FRAME, simulation.takeEvents());
  draw();
  return { simulation, draw };
}

describe('a command that lays the land along another path', () => {
  const works = (phase: 'stage' | 'undercroft') => {
    const state = stateWith({ phase, sectionsPerMinute: 16, machines: [{ kind: 'planter', run: 'stage', bay: 3 }] });
    state.money = 1e6;
    return state;
  };

  it('is drawn at once, although no tick has passed: the splice', () => {
    const state = works('undercroft');
    mainStrip(state).roll = 1;
    const { simulation, draw } = worksWith(state);
    expect(simulation.dispatch({ type: 'splice' }).ok).toBe(true);
    expect(mainStrip(simulation.state).joined).toBe(true);
    expect(draw).not.toThrow();
  });

  it('is drawn at once, although no tick has passed: the Undercroft', () => {
    const { simulation, draw } = worksWith(works('stage'));
    const { path } = mainStrip(simulation.state);
    while (mainStrip(simulation.state).path === path) {
      expect(simulation.dispatch({ type: 'unlock', id: nextUnlock(simulation.state)!.id }).ok).toBe(true);
    }
    expect(draw).not.toThrow();
  });
});
