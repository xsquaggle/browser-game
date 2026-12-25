import { expect, it } from 'vitest';
import { MAIN, Simulation, TICKS_PER_SECOND, createState } from '../sim/index.ts';
import type { InterfaceLink } from './index.ts';
import { Opening } from './opening.ts';

/** A picture that does what it is asked at once, and writes it down. */
function stage() {
  const said: string[] = [];
  const view = {
    director: { mode: 'carriage', leaveCarriage: () => { view.director.mode = 'shed'; said.push('leave'); } },
    builder: {
      status: { tool: 'hand' as 'hand' | 'place', kind: null as string | null },
      choose: (kind: string) => { view.builder.status = { tool: 'place', kind }; said.push(kind); },
      putAway: () => { view.builder.status = { tool: 'hand', kind: null }; },
    },
    markBay: (bay: { bay: number } | null) => said.push(bay ? `bay ${bay.bay}` : 'no bay'),
  };
  return { view, said };
}

function begin() {
  const { view, said } = stage();
  const simulation = new Simulation(createState(3));
  const opening = new Opening(view as unknown as InterfaceLink['view']);
  /** Plays for so long, or until something was asked of the picture. */
  const play = (seconds: number, crank = true) => {
    said.length = 0;
    for (let tick = 0; tick < seconds * TICKS_PER_SECOND && said.length === 0; tick++) {
      if (crank && !simulation.state.locomotive) simulation.dispatch({ type: 'crank' });
      simulation.step();
      opening.update(simulation.state, simulation.takeEvents(), 1 / TICKS_PER_SECOND);
    }
    return [...said];
  };
  const place = (kind: string, bay: number) => {
    view.builder.putAway();
    expect(simulation.dispatch({ type: 'place', kind, strip: MAIN, run: 'stage', bay }).ok).toBe(true);
  };
  return { simulation, view, play, place };
}

it('asks for nothing before the land has moved', () => {
  const { play } = begin();
  expect(play(60, false)).toEqual([]);
});

it('shows the shed, then holds out the first two machines for the bays that they belong in', () => {
  const { simulation, play, place } = begin();
  expect(play(10)).toEqual(['leave']);
  expect(play(30)).toEqual(['bay 0', 'crimper']);
  place('crimper', 0);
  expect(play(1)).toEqual(['no bay']);
  expect(play(60)).toEqual(['bay 1', 'flocker']);
  place('flocker', 1);
  expect(play(1)).toEqual(['no bay']);
  expect(play(60)).toEqual([]);
  expect(simulation.state.locomotive).toBe(true);
});

it('holds a machine out again after a while to somebody who put it away', () => {
  const { view, play } = begin();
  play(10);
  play(30);
  view.builder.putAway();
  expect(play(3)).toEqual([]);
  expect(play(3)).toEqual(['crimper']);
});
