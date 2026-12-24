import { expect, it } from 'vitest';
import { Simulation, TICKS_PER_SECOND, stateWith } from '../../sim/index.ts';
import type { Remark } from './chatter.ts';
import { Passengers } from './passengers.ts';

it('falls silent when the train brakes for the station, and starts afresh in the next shed', () => {
  const state = stateWith({
    phase: 'loop',
    sectionsPerMinute: 24,
    machines: [{ kind: 'crimper', run: 'floor', bay: 0 }, { kind: 'flocker', run: 'floor', bay: 1 }],
  });
  state.money = 1e9;
  const sim = new Simulation(state);
  const passengers = new Passengers();
  const ride = (until: () => boolean): Remark[] => {
    const said: Remark[] = [];
    for (let tick = 0; tick < 1200 * TICKS_PER_SECOND && !until(); tick++) {
      sim.step();
      const remark = passengers.update(sim.state, sim.takeEvents(), 1 / TICKS_PER_SECOND);
      if (remark) said.push(remark);
    }
    expect(until()).toBe(true);
    return said;
  };

  ride(() => {
    sim.dispatch({ type: 'build-station-part' });
    return sim.state.stationParts === 6;
  });
  sim.dispatch({ type: 'stop' });
  expect(ride(() => sim.state.arrival === 'braking')).not.toEqual([]);
  expect(ride(() => sim.state.arrival === 'arrived')).toEqual([]);
  sim.dispatch({ type: 'cut' });
  sim.dispatch({ type: 'next-run', keepsake: sim.state.offered[0]! });
  sim.dispatch({ type: 'crank' });
  let ticks = 0;
  const [first] = ride(() => ++ticks > 5 * TICKS_PER_SECOND);
  expect(first?.condition).toBe('we-are-off');
});
