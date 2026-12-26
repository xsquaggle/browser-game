import { describe, expect, it } from 'vitest';
import {
  CELLS_PER_SECTION, Simulation, TICKS_PER_SECOND, bayPlace, canLetGo, cellCount, cellNumber, cellsToStation, cellsTravelled,
  countrySights, createState, hasArrived, lookAt, machinePrice, machineRefund, mainStrip, nextUnlock, nextUpgrade, pieceStart, placeOf, readCountry, readSave, rollCells, secondsToLetGo, sectionOf, slotAt,
  stateWith, writeSave,
} from './index.ts';
import type { Arrival, Command, Layout, SimEvent, SimState } from './index.ts';
import { KEEPSAKES, tuning } from './numbers.ts';

const PARTS = 6;

/** A finished loop on which everything is grown over. */
function loop(layout: Partial<Layout> = {}, change?: (state: SimState) => void): Simulation {
  const state = stateWith({ phase: 'loop', sectionsPerMinute: 40, machines: [], ...layout });
  state.money = 1e9;
  change?.(state);
  return new Simulation(state);
}

const main = (sim: Simulation) => mainStrip(sim.state);
const stationSlots = (sim: Simulation) => main(sim).land.station.flatMap((parts, slot) => (parts > 0 ? [slot] : []));

function run(sim: Simulation, until: (events: SimEvent[]) => boolean, limit = 10 * 60 * TICKS_PER_SECOND): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < limit; i++) {
    sim.step();
    const events = sim.takeEvents();
    all.push(...events);
    if (until(events)) return all;
  }
  throw new Error('it never happened');
}

const reaches = (now: Arrival) => (events: SimEvent[]) => events.some((e) => e.type === 'arrival' && e.now === now);

function order(sim: Simulation, ...commands: Command[]): void {
  for (const command of commands) expect(sim.dispatch(command), command.type).toEqual({ ok: true });
}

/** Stands at the station, with the strip cut. */
function finished(layout: Partial<Layout> = {}, change?: (state: SimState) => void): Simulation {
  const sim = loop({ stationParts: PARTS, ...layout }, change);
  order(sim, { type: 'stop' });
  run(sim, reaches('arrived'));
  order(sim, { type: 'cut' });
  return sim;
}

describe('the station', () => {
  it('takes the section that is about to come onto the stage, with all that stands on it', () => {
    for (let further = 0; further < CELLS_PER_SECTION; further++) {
      const sim = loop({}, (state) => {
        mainStrip(state).steps += further;
        for (const field of ['grass', 'tree', 'house', 'snow'] as const) mainStrip(state).land[field].fill(1);
      });
      order(sim, { type: 'build-station-part' });
      const slots = stationSlots(sim);
      expect(slots).toHaveLength(CELLS_PER_SECTION);
      expect(slots[0]! % CELLS_PER_SECTION).toBe(0);
      const strip = main(sim);
      const ahead = pieceStart(strip.path, 'stage')! - placeOf(strip, slots[0]!);
      expect(ahead).toBeGreaterThan(0);
      expect(ahead).toBeLessThanOrEqual(CELLS_PER_SECTION);
      for (const slot of slots) {
        expect([strip.land.grass[slot], strip.land.tree[slot], strip.land.house[slot], strip.land.snow[slot]]).toEqual([0, 0, 0, 0]);
        expect(strip.land.seed[slot]).toBeGreaterThan(0);
      }
      expect(strip.land.tree.filter((tree) => tree === 0)).toHaveLength(CELLS_PER_SECTION);
    }
  });

  it('is left alone by every machine and grows on the same section', () => {
    const kinds = ['crimper', 'flocker', 'planter', 'shepherd'];
    const sim = loop({
      machines: [
        ...kinds.map((kind, bay) => ({ kind, run: 'stage', bay })),
        { kind: 'village-press', run: 'floor', bay: 2 }, { kind: 'weather-loft', run: 'floor', bay: 4 },
        { kind: 'shaker', run: 'ceiling', bay: 3 }, { kind: 'shaker', run: 'return', bay: 3 },
      ],
    });
    order(sim, { type: 'build-station-part' });
    const slots = stationSlots(sim);
    const from = main(sim).steps;
    const laps = run(sim, () => main(sim).steps > from + 2 * 58 * CELLS_PER_SECTION);
    order(sim, { type: 'build-station-part' }, { type: 'build-station-part' });
    expect(stationSlots(sim)).toEqual(slots);
    const { land } = main(sim);
    for (const slot of slots) {
      expect([land.station, land.ground, land.grass, land.snow, land.tree, land.house, land.sheep].map((field) => field[slot])).toEqual([
        3, 0, 0, 0, 0, 0, 0,
      ]);
    }
    const there = laps.filter((e) => e.type === 'machine-beat' && slots.includes((e.step - e.place) % cellCount(main(sim))));
    expect(there.length).toBeGreaterThan(0);
    expect(new Set(there.map((e) => 'outcome' in e && e.outcome))).toEqual(new Set(['spared']));
  });

  it('is a sight of its own, worth more with every part and never a repeat', () => {
    const sim = loop({ levels: { gearing: 4 } });
    const paid: number[] = [];
    for (let part = 1; part <= PARTS; part++) {
      order(sim, { type: 'build-station-part' });
      for (let lap = 0; lap < 2; lap++) {
        const events = run(sim, (some) => some.some((e) => e.type === 'section-seen' && e.sight === 'station'));
        const seen = events.findLast((e) => e.type === 'section-seen' && e.strip === 'near');
        expect(seen).toMatchObject({ because: 'fresh', share: 1 });
        paid.push('paid' in seen! ? seen!.paid : 0);
      }
    }
    // Ten passengers, in front of bare mountains, which are worth 0.2.
    expect(paid.map((coins) => Math.round(coins / 10.2))).toEqual([3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8]);
    expect(sim.state.postcards).not.toContain('station');
  });
});

describe('the arrival', () => {
  const layout = { stationParts: PARTS };

  it('needs the whole station', () => {
    const sim = loop({ stationParts: PARTS - 1 });
    expect(sim.dispatch({ type: 'stop' })).toEqual({ ok: false, reason: 'locked' });
    order(sim, { type: 'build-station-part' }, { type: 'stop' });
    expect(sim.dispatch({ type: 'stop' })).toEqual({ ok: false, reason: 'done' });
  });

  it('stops by itself with the station in the middle of the window, from anywhere and at any speed', () => {
    for (const sectionsPerMinute of [10, 13.7, 40, 54]) {
      for (let cells = 0; cells < 58 * CELLS_PER_SECTION; cells += 41) {
        const sim = loop({ ...layout, sectionsPerMinute }, (state) => {
          mainStrip(state).steps += cells;
          mainStrip(state).phase = 0.37;
        });
        order(sim, { type: 'stop' });
        run(sim, reaches('arrived'), 40 * 60 * TICKS_PER_SECOND);
        const strip = main(sim);
        const window = bayPlace(strip.path, 'stage', tuning.shed.windowBay - 1)!;
        expect(strip.phase).toBe(0);
        expect(strip.land.station[slotAt(strip, window)]).toBe(PARTS);
        expect(cellNumber(strip, window) % CELLS_PER_SECTION).toBe(3);
      }
    }
  });

  it('gathers speed after Stop until the gears allow no more, so that nobody waits for long', () => {
    const sim = loop({ ...layout, sectionsPerMinute: 10 }, (state) => { mainStrip(state).steps += 80; });
    const speeds: number[] = [];
    order(sim, { type: 'stop' });
    for (let i = 0; i < 3 * TICKS_PER_SECOND; i++) {
      sim.step();
      speeds.push((main(sim).speed * 60) / CELLS_PER_SECTION);
    }
    expect(speeds[0]).toBeLessThan(12);
    expect(speeds[TICKS_PER_SECOND - 1]).toBeCloseTo(32);
    expect(speeds.at(-1)).toBeCloseTo(54);
    expect(sim.state.regulator).toBe(10);
    // Called off, it goes back to what the regulator says.
    order(sim, { type: 'let-go' });
    sim.step();
    expect((main(sim).speed * 60) / CELLS_PER_SECTION).toBeCloseTo(10);

    for (let cells = 0; cells < 58 * CELLS_PER_SECTION; cells += 23) {
      const later = loop({ ...layout, sectionsPerMinute: 10 }, (state) => { mainStrip(state).steps += cells; });
      order(later, { type: 'stop' });
      expect(secondsToLetGo(later.state)).toBeLessThan(90);
    }
  });

  it('leaves the land after Stop as it would have become at the old speed', () => {
    const at = (kind: string, run: string, bay: number, pegs = '11111111') => ({ kind, run, bay, pegs });
    const works = [
      at('crimper', 'floor', 0, '11110000'), at('flocker', 'floor', 1), at('village-press', 'floor', 4, '10101010'),
      at('planter', 'floor', 7, '01010101'), at('shepherd', 'stage', 2, '11001100'), at('shaker', 'return', 5),
    ];
    const [stopped, running] = [0, 1].map(() => {
      const sim = loop({ ...layout, sectionsPerMinute: 10, machines: works });
      sim.fastForward(1500 * TICKS_PER_SECOND);
      return sim;
    });
    order(stopped!, { type: 'stop' });
    while (!hasArrived(stopped!.state)) stopped!.step();
    while (main(running!).steps < main(stopped!).steps) running!.step();
    const stands = (sim: Simulation) => ['ground', 'grass', 'tree', 'house', 'sheep', 'torn'].map((field) =>
      main(sim).land[field as 'tree'].map((it) => Number(it !== 0)).join(''));
    expect(stands(stopped!)).toEqual(stands(running!));
    expect(stands(stopped!)[3]).toContain('1111');
  });

  it('brakes evenly for 20 seconds and then crawls', () => {
    const sim = loop({ ...layout, sectionsPerMinute: 54 });
    order(sim, { type: 'stop' });
    run(sim, reaches('braking'));
    const speeds: number[] = [];
    while (!canLetGo(sim.state)) {
      sim.step();
      speeds.push(main(sim).speed);
    }
    expect(speeds.length / TICKS_PER_SECOND).toBeCloseTo(20, 0);
    expect(speeds[0]).toBeCloseTo(7.2, 1);
    expect(speeds.at(-1)).toBeCloseTo(0.8, 1);
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]!).toBeLessThanOrEqual(speeds[i - 1]!);
    // Halfway through the time, half of the speed is gone.
    expect(speeds[speeds.length / 2 | 0]).toBeCloseTo(4, 1);
    const crawl = run(sim, reaches('arrived'));
    expect(crawl.length).toBeGreaterThan(0);
  });

  it('knows all along how long it takes until the lever can be let go', () => {
    for (const sectionsPerMinute of [10, 13.7, 25, 54]) {
      for (const sections of [0, 3, 20, 41]) {
        const sim = loop({ ...layout, sectionsPerMinute }, (state) => { mainStrip(state).steps += sections * CELLS_PER_SECTION + 3; });
        expect(secondsToLetGo(sim.state)).toBeNull();
        order(sim, { type: 'stop' });
        const said: number[] = [];
        while (!canLetGo(sim.state)) {
          said.push(secondsToLetGo(sim.state)!);
          sim.step();
        }
        for (const [tick, seconds] of said.entries()) expect(Math.abs(seconds - (said.length - tick) / TICKS_PER_SECOND)).toBeLessThan(0.2);
        expect(secondsToLetGo(sim.state)).toBe(0);
        order(sim, { type: 'let-go' });
        expect(secondsToLetGo(sim.state)).toBeNull();
      }
    }
  });

  it('is called off by letting go too early, and pulled in by letting go near the station', () => {
    const sim = loop(layout);
    order(sim, { type: 'stop' }, { type: 'let-go' });
    expect(sim.state.arrival).toBe('running');
    expect(sim.dispatch({ type: 'let-go' })).toEqual({ ok: false, reason: 'locked' });

    order(sim, { type: 'stop' });
    run(sim, reaches('braking'));
    expect(sim.dispatch({ type: 'set-speed', sectionsPerMinute: 20 })).toEqual({ ok: false, reason: 'locked' });
    order(sim, { type: 'let-go' });
    expect(sim.state.arrival).toBe('running');
    sim.step();
    expect(main(sim).speed).toBeCloseTo((40 * 8) / 60);

    order(sim, { type: 'stop' });
    run(sim, () => canLetGo(sim.state));
    expect(cellsToStation(sim.state)! / CELLS_PER_SECTION).toBeCloseTo(1.5, 1);
    order(sim, { type: 'let-go' });
    expect(sim.dispatch({ type: 'let-go' })).toEqual({ ok: false, reason: 'done' });
    const from = sim.state.tick;
    run(sim, reaches('arrived'));
    expect((sim.state.tick - from) / TICKS_PER_SECOND).toBeCloseTo(7.5, 0);
  });

  it('ends all other rules, and only cutting and the next run are left', () => {
    const sim = loop({ ...layout, machines: [{ kind: 'flocker', run: 'stage', bay: 0 }] });
    expect(sim.dispatch({ type: 'cut' })).toEqual({ ok: false, reason: 'locked' });
    order(sim, { type: 'stop' });
    run(sim, reaches('arrived'));
    sim.step();
    const { tick, ...before } = structuredClone(sim.state) as SimState;
    expect(sim.state.strips.map(({ speed, moved }) => [speed, moved])).toEqual([[0, 0], [0, 0]]);
    sim.fastForward(500);
    order(sim, { type: 'time-away', seconds: 5000 });
    const { tick: later, ...after } = sim.state;
    expect(later).toBe(tick + 500);
    expect(after).toEqual(before);
    for (const command of [
      { type: 'remove', machineId: 1 }, { type: 'set-speed', sectionsPerMinute: 20 }, { type: 'upgrade', id: 'shafts' },
      { type: 'stop' }, { type: 'let-go' }, { type: 'next-run', keepsake: null },
    ] as const) expect(sim.dispatch(command)).toEqual({ ok: false, reason: 'locked' });
    order(sim, { type: 'cut' });
    expect(sim.state.arrivalSince).toBe(sim.state.tick);
    expect(sim.dispatch({ type: 'cut' })).toEqual({ ok: false, reason: 'done' });
  });

  it('can be saved and loaded at every point', () => {
    const sim = loop(layout);
    const points: SimState[] = [];
    const keep = () => points.push(structuredClone(sim.state) as SimState);
    order(sim, { type: 'stop' });
    keep();
    run(sim, reaches('braking'));
    keep();
    run(sim, () => canLetGo(sim.state));
    order(sim, { type: 'let-go' });
    keep();
    run(sim, reaches('arrived'));
    keep();
    order(sim, { type: 'cut' });
    keep();
    order(sim, { type: 'next-run', keepsake: sim.state.offered[0]! });
    keep();
    expect(points.map((state) => state.arrival)).toEqual(['stopping', 'braking', 'letting-go', 'arrived', 'cut', 'running']);
    for (const state of points) expect(readSave(writeSave(state))).toEqual({ ok: true, state });
  });

  it.each<[string, (state: SimState) => void]>([
    ['half a station', (state) => { mainStrip(state).land.station[mainStrip(state).land.station.indexOf(PARTS)] = 0; }],
    ['a station that was not paid for', (state) => { state.stationParts = 2; }],
    ['a station in the mountains', (state) => { state.strips[1]!.land.station.fill(1, 0, 8); }],
    ['an unknown arrival', (state) => { state.arrival = 'late' as Arrival; }],
    ['an unknown keepsake', (state) => { state.keepsakes = ['keepsake-anvil']; }],
    ['the same keepsake twice', (state) => { state.keepsakes = ['keepsake-roll', 'keepsake-roll']; }],
    ['a torn country', (state) => { state.countries = [{ land: 'AAAA', cells: 1 }]; }],
  ])('refuses a save with %s', (_, damage) => {
    const state = structuredClone(loop(layout).state) as SimState;
    damage(state);
    expect(readSave(writeSave(state))).toMatchObject({ ok: false, reason: 'damaged' });
  });
});

describe('the next run', () => {
  it('begins like the first, but keeps the country, the postcards and one keepsake of three', () => {
    const sim = finished({ sectionsPerMinute: 54 }, (state) => { state.postcards = ['scene-downs']; });
    const { offered, tick } = sim.state;
    expect(new Set(offered).size).toBe(3);
    const missing = KEEPSAKES.find(({ id }) => !offered.includes(id))!.id;
    for (const keepsake of [missing, null, 'nonsense']) {
      expect(sim.dispatch({ type: 'next-run', keepsake })).toEqual({ ok: false, reason: 'invalid' });
    }
    sim.takeEvents();
    order(sim, { type: 'next-run', keepsake: 'keepsake-roll' === offered[0] ? offered[1]! : offered[0]! });
    expect(sim.takeEvents()).toEqual([{ type: 'run-began', run: 2 }]);
    const fresh = createState();
    expect(sim.state).toMatchObject({
      tick, money: fresh.money, locomotive: false, stationParts: 0, arrival: 'running', offered: [], splicedAt: 0,
      postcards: ['scene-downs'], recentFares: fresh.recentFares,
    });
    expect(sim.state.keepsakes).toHaveLength(1);
    expect(sim.state.countries).toHaveLength(1);
    expect(sim.state.strips).toHaveLength(1);
    expect(main(sim).path).toEqual(mainStrip(fresh).path);
  });

  it('keeps the land as it was, station first', () => {
    const sim = finished({}, (state) => {
      const { land } = mainStrip(state);
      const from = land.station.indexOf(PARTS);
      const cells = land.station.length;
      // Behind the station comes a section of trees on hills, and after that houses.
      for (let i = 8; i < 24; i++) {
        const slot = (from + i) % cells;
        land.grass[slot] = 1;
        if (i < 16) land.tree[slot] = land.ground[slot] = 1;
        else land.house[slot] = 1;
      }
    });
    order(sim, { type: 'next-run', keepsake: sim.state.offered[0]! });
    const [country] = sim.state.countries;
    expect(countrySights(country!)).toMatchObject({ 0: 'station', 1: 'scene-hanger', 2: 'scene-cottages', 3: 'bare', length: 58 });
    const cells = readCountry(country!);
    expect(cells).toHaveLength(58 * CELLS_PER_SECTION);
    const none = { ground: false, grass: false, snow: false, tree: false, house: false, sheep: false };
    expect(cells[0]).toEqual(none);
    for (const i of [8, 15]) expect(cells[i]).toEqual({ ...none, grass: true, tree: true, ground: true });
    for (const i of [16, 23]) expect(cells[i]).toEqual({ ...none, grass: true, house: true });
    expect(cells[24]).toEqual(none);
  });

  it('knows how far the belt has moved, through every change of its length', () => {
    const state = createState();
    Object.assign(state, { locomotive: true, money: 1e9, regulator: 20 });
    mainStrip(state).roll = 100 * CELLS_PER_SECTION;
    const sim = new Simulation(state);
    let moved = 0;
    const roll = (seconds: number) => {
      for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) {
        sim.step();
        moved += main(sim).moved;
      }
      expect(cellsTravelled(main(sim)) + main(sim).phase).toBeCloseTo(moved, 5);
    };
    roll(20);
    while (nextUnlock(sim.state)?.delivered) order(sim, { type: 'unlock', id: nextUnlock(sim.state)!.id });
    expect(sim.state.unlocked).toContain('undercroft');
    roll(20);
    order(sim, { type: 'splice' });
    roll(200);
  });

  it('can start this run over, without losing what earlier runs have left', () => {
    const sim = finished();
    expect(sim.dispatch({ type: 'begin-again' })).toEqual({ ok: false, reason: 'locked' });
    order(sim, { type: 'next-run', keepsake: sim.state.offered[0]! });
    sim.fastForward(100);
    const { countries, keepsakes, tick } = structuredClone(sim.state) as SimState;
    sim.takeEvents();
    order(sim, { type: 'begin-again' });
    expect(sim.takeEvents()).toEqual([{ type: 'run-began', run: 2 }]);
    expect(sim.state).toMatchObject({ countries, keepsakes, tick, money: createState().money });
    expect(countries).toHaveLength(1);
  });

  it('pays a tenth more for every country', () => {
    const paid = (countries: number) => {
      const sim = loop({}, (state) => { state.countries = Array.from({ length: countries }, () => ({ land: 'A'.repeat(8), cells: 1 })); });
      return run(sim, (events) => events.some((e) => e.type === 'section-seen' && e.strip === 'near')).reduce(
        (sum, e) => sum + (e.type === 'section-seen' ? e.paid : 0), 0);
    };
    expect(paid(1) / paid(0)).toBeCloseTo(1.1);
    expect(paid(3) / paid(0)).toBeCloseTo(1.3);
  });

  it('offers every keepsake once, and none when there are none left', () => {
    const all = KEEPSAKES.map(({ id }) => id);
    const sim = finished({}, (state) => { state.keepsakes = all.slice(0, 4); });
    expect([...sim.state.offered].sort()).toEqual(all.slice(4).sort());
    const last = finished({}, (state) => { state.keepsakes = all; });
    expect(last.state.offered).toEqual([]);
    order(last, { type: 'next-run', keepsake: null });
    expect(last.state.keepsakes).toEqual(all);
  });

  /** A run that begins with all of the keepsakes. */
  const withAll = () => {
    const [last, ...others] = KEEPSAKES.map(({ id }) => id);
    const sim = finished({}, (state) => { state.keepsakes = others; });
    order(sim, { type: 'next-run', keepsake: last! });
    return sim;
  };

  it('gives what each keepsake promises, and they add up', () => {
    const { state } = withAll();
    expect(rollCells(state)).toBe(rollCells(createState()) * 1.25);
    expect(mainStrip(state).roll).toBe(rollCells(state));
    expect(state.levels).toEqual({ carriage: 1, boiler: 1, gearing: 0, shafts: 1 });
    expect(state.unlocked).toEqual(['peg-drums']);
    expect(state.machines).toMatchObject([{ kind: 'shepherd', strip: 'near', run: 'stage', bay: 2 }]);
    // It was given, so it is no money in hand and makes the next one no dearer.
    expect(machineRefund(state, state.machines[0]!)).toBe(0);
    expect(machinePrice(state, 'shepherd')).toBe(machinePrice(createState(), 'shepherd'));
    expect(nextUpgrade(state, 'carriage')).toMatchObject({ level: 30 });
  });

  it('still opens with the Crimper, then the Flocker, when a Shepherd stands there already', () => {
    const sim = withAll();
    const crimper = machinePrice(sim.state, 'crimper');
    run(sim, () => {
      if (!sim.state.locomotive) sim.dispatch({ type: 'crank' });
      return sim.state.money >= crimper;
    });
    expect(sim.state.unlocked).toEqual(['peg-drums', 'crimper']);
    order(sim, { type: 'place', kind: 'crimper', strip: 'near', run: 'stage', bay: 0 });
    run(sim, () => {
      if (!sim.state.locomotive) sim.dispatch({ type: 'crank' });
      return sim.state.unlocked.includes('flocker');
    });
    order(sim, { type: 'place', kind: 'flocker', strip: 'near', run: 'stage', bay: 1 });
    run(sim, () => {
      if (!sim.state.locomotive) sim.dispatch({ type: 'crank' });
      return sim.state.locomotive;
    });
  });

  it('shows the station to nobody before it is built again', () => {
    const sim = withAll();
    expect(cellsToStation(sim.state)).toBeNull();
    expect(lookAt(main(sim), sectionOf(slotAt(main(sim), 0))).sight).toBe('bare');
  });
});
