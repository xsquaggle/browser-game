import { describe, expect, it } from 'vitest';
import { CELLS_PER_SECTION, Simulation, bayPlace, stateWith } from '../sim/index.ts';
import type { Placed } from '../sim/index.ts';
import { MachineMotions } from './motion.ts';
import type { Spots } from './motion.ts';

/** Every cell has a spot of its own. */
const spotOf: Spots['spotOf'] = (_strip, slot) => ({ across: (slot % 5) - 2, rise: (slot % 3) / 3 });

function works(machines: Placed[], cellsPerSecond: number): Simulation {
  const state = stateWith({ phase: 'stage', sectionsPerMinute: 10, machines });
  // Also faster than the gearing allows.
  state.regulator = (cellsPerSecond * 60) / CELLS_PER_SECTION;
  return new Simulation(state);
}

const PLACE = bayPlace(works([], 1).state.strips[0]!.path, 'stage', 1)!;

/** Runs a machine for a while and samples its stroke several times per tick, as a screen would. */
function record(speed: number, strikeAt: number, seconds = 16) {
  // The first one leaves cells that the second need not touch again.
  const simulation = works([
    { kind: 'flocker', run: 'stage', bay: 0, pegs: '10000000' },
    { kind: 'flocker', run: 'stage', bay: 1, pegs: '10110010' },
  ], speed);
  const motions = new MachineMotions({ spotOf });
  const frames = [];
  let last = -1;
  for (let i = 0; i < seconds * 20; i++) {
    simulation.step();
    for (const alpha of [0, 0.25, 0.5, 0.75]) {
      const { state } = simulation;
      const now = state.tick - 1 + alpha;
      motions.sync(state);
      frames.push({ now, ...motions.input(state.machines[1]!, state.strips[0]!, PLACE, state.tick, alpha, { now, passed: now - last }, strikeAt) });
      last = now;
    }
  }
  return frames.slice(80);
}

describe.each([
  { speed: 4, strikeAt: 0 },
  { speed: 4, strikeAt: 0.75 },
  { speed: 12, strikeAt: 0.5 },
  { speed: 1.4, strikeAt: 0.25 },
])('a machine at $speed cells a second, touching at $strikeAt', ({ speed, strikeAt }) => {
  const frames = record(speed, strikeAt);

  it('moves without jumps in time', () => {
    for (const [i, frame] of frames.entries()) {
      const before = frames[i - 1];
      if (!before) continue;
      expect(frame.travel).toBeGreaterThanOrEqual(before.travel);
      const struck = frame.cellsSinceStrike < before.cellsSinceStrike;
      expect(frame.strikes).toBe(before.strikes + (struck ? 1 : 0));
      if (struck) continue;
      expect(frame.sinceStrike - before.sinceStrike).toBeCloseTo(0.0125, 5);
      expect(frame.charge).toBeGreaterThanOrEqual(before.charge);
    }
  });

  it('never lets its lamp blink', () => {
    const second = 80;
    let turned = -Infinity;
    let rising = false;
    let switches = 0;
    for (const [i, frame] of frames.entries()) {
      const before = frames[i - 1];
      if (!before || frame.working === before.working) continue;
      const change = frame.working - before.working;
      // It opens in a fifth of a second and closes in two fifths, at an even pace.
      if (frame.working > 0 && frame.working < 1) expect(change * second, `frame ${i}`).toBeCloseTo(change > 0 ? 5 : -2.5, 5);
      if (turned > -Infinity && change > 0 === rising) continue;
      if (turned > -Infinity) expect(i - turned, `frame ${i}`).toBeGreaterThanOrEqual(second);
      turned = i;
      rising = change > 0;
      switches += 1;
    }
    // A section passes in 8 cells. A lamp that cannot follow the pegs at that pace stays on.
    if (speed > 8) expect(switches).toBe(0);
    else expect(switches).toBeGreaterThan(1);
    if (speed > 8) for (const frame of frames) expect(frame.working).toBe(1);
  });

  it('touches the land exactly at its fraction of a cell', () => {
    for (const { travel, cellsSinceStrike } of frames) {
      const contact = travel - cellsSinceStrike;
      expect(Math.abs(contact - strikeAt - Math.round(contact - strikeAt))).toBeLessThan(1e-6);
    }
  });

  it('has its tool over the right spot at each strike, and gets there without a jump', () => {
    const cells = works([], speed).state.strips[0]!.land.seed.length;
    let strikes = 0;
    for (const [i, { travel, cellsSinceStrike, striking, across, rise }] of frames.entries()) {
      const before = frames[i - 1];
      if (!before) continue;
      // Twice as fast as the beat, and half as fast again where it is fastest.
      const most = 3 * (travel - before.travel) + 1e-9;
      expect(Math.abs(across - before.across), `frame ${i}`).toBeLessThanOrEqual(4 * most);
      expect(Math.abs(rise - before.rise), `frame ${i}`).toBeLessThanOrEqual(most);
      if (cellsSinceStrike >= before.cellsSinceStrike) continue;
      strikes += 1;
      const step = Math.round(travel - cellsSinceStrike - strikeAt);
      const spot = spotOf({} as never, (((step - PLACE) % cells) + cells) % cells, 'flocker')!;
      // A fast strip can skip the end of a beat between two frames, and be on the way to the next strike already.
      for (const near of [before.beat > 0.5 ? before : null, striking === 0 ? { across, rise } : null]) {
        if (!near) continue;
        expect(near.across).toBeCloseTo(spot.across, 5);
        expect(near.rise).toBeCloseTo(spot.rise, 5);
      }
    }
    expect(strikes).toBeGreaterThan(4);
  });

  it('knows before each contact whether it will strike', () => {
    let contacts = 0;
    let strikes = 0;
    for (const [i, frame] of frames.entries()) {
      const before = frames[i - 1];
      if (!before || Math.floor(frame.travel - strikeAt) === Math.floor(before.travel - strikeAt)) continue;
      contacts += 1;
      strikes += before.striking;
      expect(before.striking, `frame ${i}`).toBe(frame.cellsSinceStrike < 1 ? 1 : 0);
    }
    expect(strikes).toBeGreaterThan(4);
    expect(strikes).toBeLessThan(contacts);
  });
});

it('forgets everything when a save is loaded', () => {
  const motions = new MachineMotions();
  for (const seconds of [30, 1]) {
    const simulation = works([{ kind: 'crimper', run: 'stage', bay: 1 }], 2);
    simulation.fastForward(seconds * 20);
    const { state } = simulation;
    motions.sync(state);
    const input = motions.input(state.machines[0]!, state.strips[0]!, 12, state.tick, 1, { now: state.tick, passed: 1e6 }, 0);
    expect(input.sinceStrike).toBeGreaterThanOrEqual(0);
    expect(input.sinceStrike).toBeLessThan(1);
  }
});
