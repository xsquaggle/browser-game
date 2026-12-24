import { describe, expect, it } from 'vitest';
import { FixedClock, Simulation, createState, hashState, readSave, writeSave } from './index.ts';
import type { Command, SimState } from './index.ts';
import { CELLS_PER_SECTION, PEGS, STATE_VERSION, TICKS_PER_SECOND } from './types.ts';

const place = (bay: number, strip = 'near'): Command => ({
  type: 'place',
  kind: 'test-machine',
  strip,
  run: 'stage',
  bay,
});

/** Runs a fixed script of commands and ticks. */
function scriptedRun(seed: number): Simulation {
  const sim = new Simulation(createState(seed));
  sim.dispatch(place(0));
  sim.dispatch(place(2, 'far'));
  sim.fastForward(137);
  sim.dispatch(place(4));
  sim.dispatch({ type: 'remove', machineId: 1 });
  sim.dispatch({ type: 'splice', strip: 'near' });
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
    ['an unknown kind', { type: 'place', kind: 'nope', strip: 'near', run: 'stage', bay: 1 }],
    ['a taken bay', place(0)],
    ['a bay that does not exist', place(999)],
    ['a bay that is not a number', place(Number.NaN)],
    ['an unknown strip', place(1, 'nowhere')],
    ['a speed that is not finite', { type: 'set-speed', strip: 'near', speed: Number.POSITIVE_INFINITY }],
    ['cutting what is not spliced', { type: 'cut', strip: 'near' }],
    ['an id that does not exist', { type: 'remove', machineId: 999 }],
    ['moving a machine that does not exist', { type: 'move', machineId: 999, strip: 'near', run: 'stage', bay: 3 }],
    ['moving a machine off the strip', { type: 'move', machineId: 1, strip: 'near', run: 'right', bay: 0 }],
    ['pegs for a machine that does not exist', { type: 'set-pegs', machineId: 999, pegs: Array(PEGS).fill(true) }],
    ['too few pegs', { type: 'set-pegs', machineId: 1, pegs: [true, false] }],
    ['pegs that are not true or false', { type: 'set-pegs', machineId: 1, pegs: Array(PEGS).fill(1) }],
    ['an absence that is not whole seconds', { type: 'time-away', seconds: 1.5 }],
    ['an unknown command', { type: 'explode' } as unknown as Command],
  ])('rejects %s and leaves the state untouched', (_, command) => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    sim.takeEvents();
    const before = hashState(sim.state);
    const answer = sim.check(command);
    expect(answer).toMatchObject({ ok: false });
    expect(sim.dispatch(command)).toEqual(answer);
    expect(hashState(sim.state)).toBe(before);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('checks a command without doing it', () => {
    const sim = new Simulation();
    const before = hashState(sim.state);
    expect(sim.check(place(0))).toEqual({ ok: true });
    expect(hashState(sim.state)).toBe(before);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('moves a machine and keeps everything else about it', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    sim.dispatch(place(1));
    sim.fastForward(43);
    const { bay: _, strip: __, ...rest } = sim.state.machines[0]!;
    const to = { strip: 'far', run: 'home', bay: 5 };
    expect(sim.dispatch({ type: 'move', machineId: 1, ...to })).toEqual({ ok: true });
    expect(sim.state.machines[0]).toEqual({ ...rest, ...to });
    expect(sim.check({ type: 'move', machineId: 1, strip: 'near', run: 'stage', bay: 1 })).toMatchObject({ ok: false });
    // Dropping it where it already stands is allowed.
    expect(sim.check({ type: 'move', machineId: 1, ...to })).toEqual({ ok: true });
  });
});

describe('events', () => {
  it('hands each event over once', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    expect(sim.takeEvents().map((e) => e.type)).toEqual(['machine-placed']);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('reports every cell that passes a machine, struck or missed', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    // Ten cells a second, and a test machine recovers in four ticks: it misses every other one.
    sim.dispatch({ type: 'set-speed', strip: 'near', speed: 10 });
    sim.takeEvents();
    for (let i = 0; i < TICKS_PER_SECOND * 2; i++) sim.step();
    const beats = sim.takeEvents().flatMap((e) => (e.type === 'machine-beat' ? [e] : []));
    expect(beats).toHaveLength(20);
    expect(beats.map((b) => b.step)).toEqual(beats.map((_, i) => beats[0]!.step + i));
    expect(beats.filter((b) => b.outcome === 'struck')).toHaveLength(10);
    expect(beats.filter((b) => b.outcome === 'busy')).toHaveLength(10);
  });

  it('works only on the sections whose peg is on', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    const pegs = [true, false, false, true, false, true, true, false];
    expect(sim.dispatch({ type: 'set-pegs', machineId: 1, pegs })).toEqual({ ok: true });
    expect(sim.takeEvents().at(-1)).toEqual({ type: 'pegs-set', machineId: 1, kind: 'test-machine' });
    // Two whole turns of the drum, at a pace the machine can keep up with.
    sim.dispatch({ type: 'set-speed', strip: 'near', speed: 4 });
    const cells = 2 * PEGS * CELLS_PER_SECTION;
    for (let i = 0; i < (cells / 4) * TICKS_PER_SECOND; i++) sim.step();
    const beats = sim.takeEvents().flatMap((e) => (e.type === 'machine-beat' ? [e] : []));
    expect(beats).toHaveLength(cells);
    for (const beat of beats) {
      const section = Math.floor((beat.step - beat.place) / CELLS_PER_SECTION);
      expect(beat.outcome).toBe(pegs[section % PEGS] ? 'struck' : 'off');
    }
  });

  it('drops events while fast-forwarding', () => {
    const sim = new Simulation();
    sim.dispatch(place(0));
    sim.takeEvents();
    sim.fastForward(500);
    expect(sim.takeEvents()).toEqual([]);
    expect(sim.state.machines[0]?.struckAt).toBeGreaterThan(0);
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
    ['a missing list', JSON.stringify({ ...good, state: { ...good.state, strips: null } })],
    ['land of the wrong length', JSON.stringify(good).replace('"grass":[', '"grass":[0,')],
    ['land with a hole in it', JSON.stringify(good).replace(/"grass":\[\d+/, '"grass":[null')],
    ['a path that does not close', JSON.stringify(good).replace('"sections":18', '"sections":17')],
    ['a broken machine', JSON.stringify({ ...good, state: { ...good.state, machines: [{ id: 1 }] } })],
    ['a machine with a missing peg', JSON.stringify(good).replace('"pegs":[true,', '"pegs":[')],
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
