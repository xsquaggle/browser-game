import { describe, expect, it } from 'vitest';
import { FixedClock, Simulation, createState, hashState, readSave, writeSave } from './index.ts';
import type { Command, SimState } from './index.ts';
import { STATE_VERSION, TICKS_PER_SECOND } from './types.ts';

const place = (x: number, z = 0): Command => ({
  type: 'place',
  kind: 'test-machine',
  position: { x, y: 0, z },
  turns: 0,
});

/** Runs a fixed script of commands and ticks. */
function scriptedRun(seed: number): Simulation {
  const sim = new Simulation(createState(seed));
  sim.dispatch(place(0));
  sim.dispatch(place(2, 3));
  sim.fastForward(137);
  sim.dispatch(place(4));
  sim.dispatch({ type: 'remove', machineId: 1 });
  sim.fastForward(400);
  return sim;
}

describe('determinism', () => {
  it('gives the same state for the same seed and commands', () => {
    expect(hashState(scriptedRun(7).state)).toBe(hashState(scriptedRun(7).state));
  });

  it('gives a different state for a different seed', () => {
    expect(hashState(scriptedRun(7).state)).not.toBe(hashState(scriptedRun(8).state));
  });

  it('reaches the same state tick by tick and in one fast-forward', () => {
    const slow = new Simulation(createState(3));
    const fast = new Simulation(createState(3));
    for (const sim of [slow, fast]) sim.dispatch(place(0));
    for (let i = 0; i < 500; i++) slow.step();
    fast.fastForward(500);
    expect(slow.state).toEqual(fast.state);
  });
});

describe('commands', () => {
  it.each<[string, Command]>([
    ['an unknown kind', { type: 'place', kind: 'nope', position: { x: 1, y: 0, z: 1 }, turns: 0 }],
    ['a taken position', place(0)],
    ['a position that is not finite', place(Number.NaN)],
    ['an id that does not exist', { type: 'remove', machineId: 999 }],
    ['an unknown command', { type: 'explode' } as unknown as Command],
  ])('rejects %s and leaves the state untouched', (_, command) => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    sim.takeEvents();
    const before = hashState(sim.state);
    expect(sim.dispatch(command)).toMatchObject({ ok: false });
    expect(hashState(sim.state)).toBe(before);
    expect(sim.takeEvents()).toEqual([]);
  });
});

describe('events', () => {
  it('hands each event over once', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    expect(sim.takeEvents().map((e) => e.type)).toEqual(['machine-placed']);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('drops events while fast-forwarding', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    sim.takeEvents();
    sim.fastForward(500);
    expect(sim.takeEvents()).toEqual([]);
    expect(sim.state.delivered['test-item']).toBeGreaterThan(0);
  });
});

describe('saving', () => {
  it('continues from a save exactly as if it had never stopped', () => {
    const original = scriptedRun(5);
    const loaded = readSave(writeSave(original.state));
    if (!loaded.ok) throw new Error(loaded.detail);
    const resumed = new Simulation(loaded.state);
    expect(resumed.state).toEqual(original.state);
    original.fastForward(300);
    resumed.fastForward(300);
    expect(hashState(resumed.state)).toBe(hashState(original.state));
  });

  const good = JSON.parse(writeSave(scriptedRun(5).state)) as { version: number; state: SimState };
  const text = JSON.stringify(good);

  it.each<[string, string]>([
    ['an empty string', ''],
    ['a cut-off save', text.slice(0, text.length / 2)],
    ['another program\'s JSON', '{"hello":1}'],
    ['a bare null', 'null'],
    ['a missing state', JSON.stringify({ ...good, state: undefined })],
    ['a missing list', JSON.stringify({ ...good, state: { ...good.state, items: null } })],
    ['a broken machine', JSON.stringify({ ...good, state: { ...good.state, machines: [{ id: 1 }] } })],
    ['a number that became null', JSON.stringify({ ...good, state: { ...good.state, tick: Number.NaN } })],
  ])('reports %s as damaged', (_, damaged) => {
    expect(readSave(damaged)).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('refuses a save from a later build', () => {
    const newer = JSON.stringify({ ...good, version: STATE_VERSION + 1 });
    expect(readSave(newer)).toMatchObject({ ok: false, reason: 'too-new' });
  });

  it('refuses an old save with no migration, and accepts one with a migration', () => {
    const old = JSON.stringify({ ...good, version: STATE_VERSION - 1, state: { was: good.state } });
    expect(readSave(old, {})).toMatchObject({ ok: false, reason: 'too-old' });
    const migrations = { [STATE_VERSION - 1]: (s: unknown) => (s as { was: SimState }).was };
    expect(readSave(old, migrations)).toEqual({ ok: true, state: good.state });
    const broken = { [STATE_VERSION - 1]: () => { throw new Error('bad'); } };
    expect(readSave(old, broken)).toMatchObject({ ok: false, reason: 'damaged' });
  });
});

describe('clock', () => {
  it('runs the right number of ticks whatever the frame rate', () => {
    for (const fps of [24, 60, 144]) {
      const clock = new FixedClock(TICKS_PER_SECOND);
      let ticks = 0;
      for (let i = 0; i < fps * 10; i++) ticks += clock.push(1 / fps);
      expect(ticks).toBe(TICKS_PER_SECOND * 10);
      expect(clock.alpha).toBeGreaterThanOrEqual(0);
      expect(clock.alpha).toBeLessThanOrEqual(1);
    }
  });

  it('drops time after a long stall', () => {
    const clock = new FixedClock(TICKS_PER_SECOND, 5);
    expect(clock.push(60)).toBe(5);
    expect(clock.push(0)).toBe(0);
  });
});
