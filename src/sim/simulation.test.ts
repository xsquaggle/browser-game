import { describe, expect, it } from 'vitest';
import { FixedClock, Simulation, createState, hashState, outcomeAt, readSave, stateWith, writeSave } from './index.ts';
import type { Command, SimState, Upgrade } from './index.ts';
import { CELLS_PER_SECTION, PEGS, STATE_VERSION, TICKS_PER_SECOND } from './types.ts';

const place = (bay: number, kind = 'crimper', strip = 'near', run = 'stage'): Command => ({ type: 'place', kind, strip, run, bay });

/** A small open belt that has just started, with money to spend. */
function started(seed = 1): Simulation {
  const state = stateWith({ phase: 'stage', sectionsPerMinute: 10, machines: [], levels: { gearing: 2, boiler: 1 } }, seed);
  state.money = 1e6;
  return new Simulation(state);
}

/** Every machine, both strips, and most commands, from the open belt to the third lap of the loop. */
function scriptedRun(seed: number): Simulation {
  const all = (runs: Record<string, string[]>) =>
    Object.entries(runs).flatMap(([run, kinds]) => kinds.map((kind, bay) => ({ kind, run, bay, pegs: '11011010' })));
  const state = stateWith({
    phase: 'undercroft',
    sectionsPerMinute: 54,
    machines: all({ floor: ['flocker', 'flocker', 'planter', 'village-press'], stage: ['crimper', 'flocker', 'shepherd', 'planter'] }),
    mountains: all({ stage: ['crimper', 'flocker'], return: ['flocker'] }),
  }, seed);
  state.money = 1e6;
  state.strips[0]!.roll = 300;
  const sim = new Simulation(state);
  const issue = (command: Command) => {
    const result = sim.dispatch(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
  };
  sim.fastForward(137);
  issue({ type: 'remove', machineId: 1 });
  issue({ type: 'splice' });
  issue({ type: 'unlock', id: 'night-carriage' });
  sim.fastForward(1400);
  issue({ type: 'unlock', id: 'weather-loft' });
  issue(place(4, 'shaker', 'near', 'return'));
  issue(place(5, 'weather-loft', 'near', 'floor'));
  issue({ type: 'hang-night', bay: 1 });
  issue({ type: 'time-away', seconds: 100 });
  issue({ type: 'set-shaft', run: 'floor', fast: true });
  sim.fastForward(1700);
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
    const [slow, fast] = [started(3), started(3)];
    for (const sim of [slow, fast]) for (const [bay, kind] of ['crimper', 'flocker', 'planter'].entries()) sim.dispatch(place(bay, kind));
    for (let i = 0; i < 500; i++) slow.step();
    fast.fastForward(500);
    expect(slow.state).toEqual(fast.state);
  });
});

describe('commands', () => {
  it.each<[string, Command]>([
    ['an unknown kind', place(1, 'nope')],
    ['a taken bay', place(0)],
    ['a bay that does not exist', place(999)],
    ['a bay that is not a number', place(Number.NaN)],
    ['an unknown strip', place(1, 'crimper', 'nowhere')],
    ['a speed that is not finite', { type: 'set-speed', sectionsPerMinute: Number.POSITIVE_INFINITY }],
    ['an id that does not exist', { type: 'remove', machineId: 999 }],
    ['moving a machine that does not exist', { type: 'move', machineId: 999, strip: 'near', run: 'stage', bay: 3 }],
    ['moving a machine onto a wheel', { type: 'move', machineId: 1, strip: 'near', run: 'great-wheel', bay: 0 }],
    ['pegs for a machine that does not exist', { type: 'set-pegs', machineId: 999, pegs: Array(PEGS).fill(true) }],
    ['too few pegs', { type: 'set-pegs', machineId: 1, pegs: [true, false] }],
    ['pegs that are not true or false', { type: 'set-pegs', machineId: 1, pegs: Array(PEGS).fill(1) }],
    ['an unlock that does not exist', { type: 'unlock', id: 'nope' }],
    ['an upgrade that is no upgrade', { type: 'upgrade', id: 'constructor' }],
    ['an absence that is not whole seconds', { type: 'time-away', seconds: 1.5 }],
    ['a shaft that does not exist', { type: 'set-shaft', run: 'drop', fast: true }],
    ['a shaft that is neither fast nor slow', { type: 'set-shaft', run: 'stage', fast: 'very' } as unknown as Command],
    ['an unknown command', { type: 'explode' } as unknown as Command],
  ])('rejects %s and leaves the state untouched', (_, command) => {
    const sim = started();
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
    const sim = started();
    const before = hashState(sim.state);
    expect(sim.check(place(0))).toEqual({ ok: true });
    expect(hashState(sim.state)).toBe(before);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('moves a machine and keeps everything else about it', () => {
    const sim = started();
    sim.dispatch(place(0));
    sim.dispatch({ type: 'set-pegs', machineId: 1, pegs: [true, false, true, true, true, true, false, true] });
    sim.fastForward(43);
    const { bay: _, ...rest } = sim.state.machines[0]!;
    const to = { strip: 'near', run: 'stage', bay: 3 };
    expect(sim.dispatch({ type: 'move', machineId: 1, ...to })).toEqual({ ok: true });
    expect(sim.state.machines[0]).toEqual({ ...rest, ...to });
    // Dropping it where it already stands is allowed.
    expect(sim.check({ type: 'move', machineId: 1, ...to })).toEqual({ ok: true });
  });
});

describe('events', () => {
  it('hands each event over once', () => {
    const sim = started();
    sim.dispatch(place(0));
    expect(sim.takeEvents().map((e) => e.type)).toEqual(['machine-placed']);
    expect(sim.takeEvents()).toEqual([]);
  });

  it('reports every cell that passes a machine', () => {
    const sim = started();
    sim.dispatch(place(0));
    sim.dispatch({ type: 'set-speed', sectionsPerMinute: 32 });
    sim.takeEvents();
    const { steps } = sim.state.strips[0]!;
    for (let i = 0; i < TICKS_PER_SECOND * 60; i++) sim.step();
    const beats = sim.takeEvents().flatMap((e) => (e.type === 'machine-beat' ? [e] : []));
    expect(beats).toHaveLength(sim.state.strips[0]!.steps - steps);
    expect(beats.map((b) => b.step)).toEqual(beats.map((_, i) => steps + 1 + i));
    // A Crimper covers 16 sections a minute, and here come 32.
    expect(beats.filter((b) => b.outcome === 'struck').length / beats.length).toBeCloseTo(0.5, 1);
    expect(beats.filter((b) => b.outcome === 'busy').length / beats.length).toBeCloseTo(0.5, 1);
  });

  it('works only on the sections whose peg is on', () => {
    const sim = started();
    sim.dispatch(place(0, 'flocker'));
    const pegs = [true, false, false, true, false, true, true, false];
    expect(sim.dispatch({ type: 'set-pegs', machineId: 1, pegs })).toEqual({ ok: true });
    expect(sim.takeEvents().at(-1)).toEqual({ type: 'pegs-set', machineId: 1, kind: 'flocker' });
    // Two whole turns of the drum.
    const cells = 2 * PEGS * CELLS_PER_SECTION;
    const end = sim.state.strips[0]!.steps + cells;
    while (sim.state.strips[0]!.steps < end) sim.step();
    const beats = sim.takeEvents().flatMap((e) => (e.type === 'machine-beat' ? [e] : []));
    expect(beats).toHaveLength(cells);
    for (const beat of beats) {
      const section = Math.floor((beat.step - beat.place) / CELLS_PER_SECTION);
      expect(beat.outcome).toBe(pegs[section % PEGS] ? 'struck' : 'off');
    }
  });

  it('can tell the next beat beforehand', () => {
    const sim = scriptedRun(2);
    let told = 0;
    for (let i = 0; i < 600; i++) {
      const before = structuredClone(sim.state);
      sim.takeEvents();
      sim.step();
      for (const beat of sim.takeEvents()) {
        const strip = before.strips.find((s) => beat.type === 'machine-beat' && s.id === beat.strip);
        // Another machine may have worked on the same tick, but never on the same cell.
        if (beat.type !== 'machine-beat' || !strip || strip.steps + 1 !== beat.step) continue;
        const machine = before.machines.find((m) => m.id === beat.machineId)!;
        const now = sim.state.machines.find((m) => m.id === beat.machineId)!;
        const charge = beat.outcome === 'struck' ? now.charge + 1 : now.charge;
        expect(outcomeAt(strip, machine, beat.place - 1, charge)).toBe(beat.outcome);
        told += 1;
      }
    }
    expect(told).toBeGreaterThan(500);
  });

  it('drops events while fast-forwarding', () => {
    const sim = started();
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

  it('accepts the state at every point of the game', () => {
    for (const state of [
      createState(),
      stateWith({ phase: 'stage', sectionsPerMinute: 10, machines: [] }),
      stateWith({ phase: 'undercroft', sectionsPerMinute: 10, machines: [] }),
      stateWith({ phase: 'loop', sectionsPerMinute: 10, machines: [] }),
    ]) expect(readSave(writeSave(state))).toEqual({ ok: true, state });
  });

  const good = JSON.parse(writeSave(scriptedRun(5).state)) as { version: number; state: SimState };
  const text = JSON.stringify(good);
  const changed = (change: Partial<Record<keyof SimState, unknown>>) => JSON.stringify({ ...good, state: { ...good.state, ...change } });
  const replaced = (from: string | RegExp, to: string) => {
    const result = text.replace(from, to);
    if (result === text) throw new Error(`no ${from} in the save`);
    return result;
  };

  it.each<[string, string]>([
    ['an empty string', ''],
    ['a cut-off save', text.slice(0, text.length / 2)],
    ['another program\'s JSON', '{"hello":1}'],
    ['a bare null', 'null'],
    ['a missing state', JSON.stringify({ ...good, state: undefined })],
    ['a missing list', changed({ strips: null })],
    ['land of the wrong length', replaced('"grass":[', '"grass":[0,')],
    ['land with a hole in it', replaced(/"grass":\[\d+/, '"grass":[null')],
    ['a path that does not close', replaced('"id":"great-wheel","kind":"wheel","sections":8', '"id":"great-wheel","kind":"wheel","sections":7')],
    ['a strip without its stage', replaced('"id":"stage"', '"id":"stairs"')],
    ['a broken machine', changed({ machines: [{ id: 1 }] })],
    ['a machine of an unknown kind', replaced('"kind":"crimper"', '"kind":"windmill"')],
    ['a machine with an unknown fitting', replaced('"fitting":null', '"fitting":"wings"')],
    ['a machine with a fitting that does not fit it', replaced('"fitting":null', '"fitting":"mallet"')],
    ['a feeler with an unknown setting', replaced('"feels":"clear"', '"feels":"warm"')],
    ['a machine with a missing peg', replaced('"pegs":[true,', '"pegs":[')],
    ['a machine where there is no bay', replaced('"run":"stage","bay":0', '"run":"stage","bay":77')],
    ['a number that became null', changed({ tick: Number.NaN })],
    ['money that is no number', changed({ money: '12' })],
    ['an upgrade beyond the last', changed({ levels: { ...good.state.levels, shafts: 9 } })],
    ['a missing upgrade', changed({ levels: {} })],
    ['a shaft that is missing', changed({ shafts: { ...good.state.shafts, floor: undefined } })],
    ['no main strip', changed({ strips: good.state.strips.slice(1), machines: [] })],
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

describe('old saves', () => {
  /** No save from then has a night carriage. */
  const latest = { ...scriptedRun(5).state, night: null, nightPassed: '' };
  const { shafts: _, ...now } = latest;
  const { shafts } = createState();
  const levels: Partial<Record<Upgrade, number>> = { ...now.levels };
  delete levels.shafts;
  const before = now.machines.map(({ lift: __, ...machine }) => machine);
  const load = (version: number, machines: object[]) => {
    const loaded = readSave(JSON.stringify({ ...JSON.parse(writeSave(createState())), version, state: { ...now, levels, machines } }));
    if (!loaded.ok) throw new Error(loaded.detail);
    return loaded.state;
  };

  it('from before there were shafts load with slow ones, and with hoists that have yet to begin', () => {
    const machines = before.map((machine) => ({ ...machine, lift: 0 }));
    expect(load(7, before)).toEqual({ ...now, machines, levels: { ...levels, shafts: 0 }, shafts });
  });

  it('with more steps than there are now, or with a flywheel, load without them', () => {
    const { machines, ...state } = latest;
    const old = { ...state, levels: { ...state.levels, boiler: 5, shafts: 3 }, machines: machines.map((machine) => ({ ...machine, fitting: 'flywheel' })) };
    const loaded = readSave(JSON.stringify({ ...JSON.parse(writeSave(createState())), version: 8, state: old }));
    expect(loaded).toMatchObject({ ok: true, state: { levels: { boiler: 4, shafts: 2 }, shafts: createState().shafts } });
    if (loaded.ok) expect(loaded.state.machines).toEqual(machines.map((machine) => ({ ...machine, fitting: null })));
  });

  it('with oil and paste load without them, and with a shaft for the keepsake that brought paste', () => {
    const old = { ...latest, levels: { ...latest.levels, oil: 2, paste: 1, shafts: 1 }, keepsakes: ['keepsake-roll', 'keepsake-paste'] };
    const loaded = readSave(JSON.stringify({ ...JSON.parse(writeSave(createState())), version: 9, state: old }));
    const levels = { ...latest.levels, shafts: 2 };
    expect(loaded).toEqual({ ok: true, state: { ...latest, levels, keepsakes: ['keepsake-roll', 'keepsake-shaft'] } });
  });

  it('from before there were fittings load with none', () => {
    expect(load(6, before.map(({ fitting: _, feels: __, ...machine }) => machine))).toEqual(load(7, before));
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
