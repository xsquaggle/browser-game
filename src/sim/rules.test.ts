import { describe, expect, it } from 'vitest';
import { manifest } from '../content/manifest.ts';
import {
  CELLS_PER_SECTION, Simulation, TICKS_PER_SECOND, bayPlace, cellCount, cellNumber, createState, fastRuns, fittingPrice, fittingsFor,
  lookAt, machinePace, machinePrice, machineRefund, mainStrip, nextUnlock, pathPoints, pegAt, rollCells, sectionOf, slotAt, speedLimits,
  stateWith, steam, worksWithoutPeg,
} from './index.ts';
import { FITTINGS, SNOW_MULTIPLIER } from './numbers.ts';
import type { Command, Feel, Layout, LandField, Placed, SimEvent, SimState } from './index.ts';

/** Works on the stage alone, at a speed every machine can keep up with. */
const stage = (machines: Placed[], sectionsPerMinute = 10, extra: Partial<Layout> = {}) =>
  running({ phase: 'stage', sectionsPerMinute, machines, levels: {}, ...extra });

function running(layout: Layout, change?: (state: SimState) => void): Simulation {
  const state = stateWith(layout);
  // Long runs must not end in the splice.
  if (!mainStrip(state).joined) mainStrip(state).roll = 1e6;
  change?.(state);
  return new Simulation(state);
}

/** So much steam and pace that every machine on the stage keeps up. */
const quick: Partial<Layout> = { levels: { boiler: 4, shafts: 1 }, fast: ['stage'] };

const on = (kind: string, bay: number, pegs = '11111111', run = 'stage'): Placed => ({ kind, run, bay, pegs });

/** Moves the belt on by whole sections and returns what happened. */
function roll(sim: Simulation, sections: number): SimEvent[] {
  const events: SimEvent[] = [];
  const target = mainStrip(sim.state).steps + sections * CELLS_PER_SECTION;
  while (mainStrip(sim.state).steps < target) {
    sim.step();
    events.push(...sim.takeEvents());
  }
  return events;
}

const of = <T extends SimEvent['type']>(events: SimEvent[], type: T) =>
  events.filter((event) => event.type === type) as Extract<SimEvent, { type: T }>[];

/** The share of cells between two places that carry something. */
function share(sim: Simulation, field: LandField, from: number, to: number): number {
  const strip = mainStrip(sim.state);
  let covered = 0;
  for (let place = from; place < to; place++) if (strip.land[field][slotAt(strip, place)] !== 0) covered++;
  return covered / (to - from);
}

/** What passengers saw, section by section, once the land has come through from the first machine. */
function sights(sim: Simulation, sections = 16): string[] {
  roll(sim, 30);
  return of(roll(sim, sections), 'section-seen').filter((e) => e.strip === 'near').map((e) => e.sight);
}

describe('pace', () => {
  it('leaves bald patches when the belt is too fast for a machine', () => {
    // A Flocker covers 16 sections a minute.
    for (const [speed, covered] of [[16, 1], [32, 0.5], [48, 0.33]] as const) {
      const sim = stage([on('flocker', 0)], speed, { levels: { gearing: 3, boiler: 4 } });
      roll(sim, 40);
      expect(share(sim, 'grass', 16, 80)).toBeCloseTo(covered, 1);
    }
  });

  it('saves up work for two sections while a peg is off', () => {
    const sim = stage([on('flocker', 0, '10101010')], 32, { levels: { gearing: 3, boiler: 4 } });
    const strikes = of(roll(sim, 64), 'machine-beat').slice(200);
    expect(strikes.filter((beat) => beat.outcome === 'busy')).toHaveLength(0);
  });

  it('lets a second machine fill the gaps of the first', () => {
    const sim = stage([on('flocker', 0), on('flocker', 1)], 32, { levels: { gearing: 3, boiler: 4 } });
    roll(sim, 40);
    expect(share(sim, 'grass', 24, 80)).toBe(1);
  });

});

describe('order', () => {
  it.each(['planter', 'shepherd', 'village-press'])('wastes the stroke of a %s on land without grass', (kind) => {
    const beats = of(roll(stage([on(kind, 0)], 10, { levels: { boiler: 4 } }), 10), 'machine-beat');
    const struck = beats.filter((beat) => beat.outcome === 'struck');
    expect(struck.length).toBeGreaterThan(0);
    expect(struck.some((beat) => beat.took)).toBe(false);
  });

  it('presses hills under pegs and flat ground between them, and grass away', () => {
    const sim = stage([on('flocker', 0), on('crimper', 1, '11110000')]);
    roll(sim, 30);
    expect(share(sim, 'grass', 16, 80)).toBe(0);
    expect(share(sim, 'ground', 14, 14 + 64)).toBeCloseTo(0.5, 2);
  });

  it('lifts the Crimper over whatever stands', () => {
    const sim = stage([on('flocker', 0), on('planter', 1, '10101010'), on('crimper', 2)], 10, { levels: { boiler: 4 } });
    roll(sim, 30);
    expect(share(sim, 'tree', 24, 88)).toBeCloseTo(0.5, 1);
    expect(share(sim, 'ground', 24, 88)).toBeCloseTo(0.5, 1);
    expect(share(sim, 'grass', 24, 88)).toBeCloseTo(0.5, 1);
  });

  it('flattens most trees under a Village Press, and none that are planted after it', () => {
    const after = stage([on('flocker', 0), on('planter', 1), on('village-press', 2, '10001000')], 10, quick);
    const before = stage([on('flocker', 0), on('village-press', 1, '10001000'), on('planter', 2)], 10, quick);
    for (const sim of [after, before]) roll(sim, 60);
    expect(share(after, 'tree', 30, 80)).toBeLessThan(0.9);
    expect(share(before, 'tree', 30, 80)).toBe(1);
  });

  it('spares cells that already have what a machine would add', () => {
    const beats = of(roll(stage([on('flocker', 0), on('flocker', 1)]), 40), 'machine-beat').slice(-100);
    expect(beats.filter((beat) => beat.bay === 1).every((beat) => beat.outcome === 'spared')).toBe(true);
  });
});

describe('setting and falling', () => {
  // From bay 3 to the bend are 76 cells of stage and half the Great Wheel, 10.5 sections. Houses take 20 seconds.
  it.each([[31, false], [32, true]])('at %i sections a minute houses from the last bay fall: %s', (speed, falls) => {
    const sim = stage([on('flocker', 0), on('flocker', 1), on('village-press', 3)], speed, { levels: { gearing: 3, boiler: 4 } });
    const fell = of(roll(sim, 60), 'thing-fell');
    expect(fell.length > 0).toBe(falls);
    for (const event of fell) expect(event).toMatchObject({ thing: 'house', cause: 'unset', onto: 'pit' });
  });

  it('drops from the inner wheel onto the end of the floor run, where it stands again', () => {
    const sim = running({
      phase: 'undercroft', sectionsPerMinute: 30, levels: { gearing: 3, boiler: 4 },
      machines: [on('flocker', 0, undefined, 'floor'), on('planter', 9, undefined, 'floor')],
    });
    const fell = of(roll(sim, 40), 'thing-fell');
    expect(fell.length).toBeGreaterThan(0);
    const floorEnd = bayPlace(mainStrip(sim.state).path, 'floor', 9);
    for (const event of fell) expect(event).toMatchObject({ cause: 'unset', at: floorEnd });
    expect(fell.some((event) => event.onto === 'land')).toBe(true);
  });

  it('leaves a hole where something fell, until a machine works there', () => {
    const sim = running({
      phase: 'undercroft', sectionsPerMinute: 30, levels: { gearing: 3, boiler: 4 },
      machines: [on('flocker', 0, undefined, 'floor'), on('village-press', 9, undefined, 'floor'), on('planter', 1)],
    });
    const strip = mainStrip(sim.state);
    const planter = bayPlace(strip.path, 'stage', 1)!;
    const seen = { fell: 0, mended: 0, left: 0 };
    let before = 0;
    for (let tick = 0; tick < 90 * TICKS_PER_SECOND; tick++) {
      sim.step();
      for (const event of sim.takeEvents()) {
        if (event.type === 'thing-fell') {
          expect(strip.land.torn[slotAt(strip, event.place)]).toBe(2);
          seen.fell++;
        }
        if (event.type === 'machine-beat' && event.kind === 'planter' && before !== 0) {
          expect(strip.land.torn[slotAt(strip, planter)]).toBe(event.outcome === 'struck' ? 0 : 2);
          seen[event.outcome === 'struck' ? 'mended' : 'left']++;
        }
      }
      // What the Planter meets on the next step.
      before = strip.land.torn[slotAt(strip, planter - 1)]!;
    }
    expect(seen.fell).toBeGreaterThan(20);
    expect(seen.mended).toBeGreaterThan(5);
    expect(seen.left).toBeGreaterThan(5);
  });

  it('lets snow slide off when the strip turns over', () => {
    const sim = running({
      phase: 'loop', sectionsPerMinute: 10, levels: { boiler: 4 },
      machines: [on('weather-loft', 5, undefined, 'floor')],
    });
    roll(sim, 40);
    expect(share(sim, 'snow', 50, 96)).toBe(1);
    expect(share(sim, 'snow', 97, 190)).toBe(0);
  });

  it('shakes things from the ceiling onto the floor below', () => {
    const sim = running({
      phase: 'loop', sectionsPerMinute: 10, levels: { boiler: 4 },
      machines: [
        on('flocker', 0, undefined, 'floor'), on('shepherd', 1, undefined, 'floor'), on('shaker', 4, undefined, 'ceiling'),
      ],
    });
    const fell = of(roll(sim, 60), 'thing-fell');
    const { path } = mainStrip(sim.state);
    expect(fell.length).toBeGreaterThan(0);
    for (const event of fell) {
      expect(event).toMatchObject({ thing: 'sheep', cause: 'shaken', place: bayPlace(path, 'ceiling', 4) });
      expect(Math.floor(event.at / CELLS_PER_SECTION)).toBe(4);
    }
  });

  it('shakes land blank, all but the station', () => {
    const sim = running({
      phase: 'loop', sectionsPerMinute: 10, levels: { boiler: 4 }, stationParts: 1, machines: [on('shaker', 5, undefined, 'return')],
    });
    const strip = mainStrip(sim.state) as SimState['strips'][number];
    const { land } = strip;
    const lap = land.grass.length / CELLS_PER_SECTION;
    // A hill from before the splice, with something on it, which no Crimper could press flat.
    for (let slot = 0; slot < land.grass.length; slot++) {
      if (!land.station[slot]) land.ground[slot] = land.grass[slot] = land.tree[slot] = 1;
    }
    const station = land.station.filter(Boolean).length;
    roll(sim, lap + 1);
    for (const field of ['ground', 'grass', 'tree'] as const) expect(land[field].some(Boolean), field).toBe(false);
    expect(land.station.filter(Boolean)).toHaveLength(station);
    // Blank land takes nothing more out of it.
    const beats = of(roll(sim, lap), 'machine-beat').filter((beat) => beat.kind === 'shaker');
    expect(new Set(beats.map((beat) => beat.outcome))).toEqual(new Set(['spared']));
  });

  const aboveTheNets = () => running({
    phase: 'loop', sectionsPerMinute: 40, levels: { gearing: 3, boiler: 4 },
    machines: [on('flocker', 0), on('planter', 1), on('planter', 3), on('shepherd', 2)],
  });

  it('nets what falls from the return run, and hoists it to the nearest machine that can use it, for free', () => {
    const sim = aboveTheNets();
    const state = sim.state as SimState;
    const { nets } = mainStrip(state);
    const charges = () => state.machines.map((machine) => machine.charge);
    const step = () => roll(sim, 1 / CELLS_PER_SECTION);
    for (const machine of state.machines) [machine.charge, machine.lift] = [0, 4];
    nets.tree[9] = 3;
    const lifted = of(step(), 'thing-hoisted');
    expect(lifted).toEqual(Array(3).fill({ type: 'thing-hoisted', thing: 'tree', strip: 'near', bay: 9, machineId: state.machines[2]!.id }));
    // Both Planters have room for them, and bay 3 is nearer than bay 1.
    const [, near, far, sheep] = [charges()[0], charges()[2]!, charges()[1]!, charges()[3]!];
    expect(near).toBeGreaterThan(far + 1);
    expect(sheep).toBeLessThan(1);
    expect(nets.tree[9]).toBe(0);
    // Nobody can use a house, and nobody has room for a hundred trees.
    nets.house[1] = 1;
    nets.tree[0] = 100;
    step();
    expect(nets.house[1]).toBe(1);
    expect(nets.tree[0]).toBeGreaterThan(60);
    roll(sim, 200);
    expect(nets.tree[0]).toBe(0);
  });

  it('hoists as much to a machine as it could stand by itself in that time, and leaves the rest in the nets', () => {
    const sim = aboveTheNets();
    const planters = sim.state.machines.filter(({ kind }) => kind === 'planter');
    const { nets } = mainStrip(sim.state as SimState);
    nets.tree[4] = 1000;
    for (let tick = 0; tick < 60 * TICKS_PER_SECOND; tick++) sim.step();
    expect(of(sim.takeEvents(), 'thing-hoisted')).toHaveLength(1000 - nets.tree[4]!);
    const own = planters.length * machinePace(sim.state, 'planter', planters[0]!) * CELLS_PER_SECTION;
    expect(1000 - nets.tree[4]!).toBeGreaterThan(own * 0.9);
    expect(1000 - nets.tree[4]!).toBeLessThanOrEqual(own);
  });
});

describe('scenes and fares', () => {
  it('are what covers at least two of the eight cells of a section', () => {
    expect(new Set(sights(stage([])))).toEqual(new Set(['bare']));
    expect(new Set(sights(stage([on('flocker', 0)])))).toEqual(new Set(['scene-meadow']));
    expect(new Set(sights(stage([on('crimper', 0), on('flocker', 1)])))).toEqual(new Set(['scene-downs']));
    const strip = mainStrip(createState());
    const { land } = structuredClone(strip) as SimState['strips'][number];
    const seen = [1, 2, 8].map((cells) => {
      land.grass.fill(1, 0, cells);
      return lookAt({ land }, 0);
    });
    expect(seen).toMatchObject([{ sight: 'bare' }, { sight: 'scene-meadow', fare: 0.25 }, { sight: 'scene-meadow', fare: 1 }]);
  });

  it('hides sheep under snow', () => {
    const sim = running({
      phase: 'loop', sectionsPerMinute: 10, levels: { boiler: 4, shafts: 2 }, fast: ['stage', 'return'],
      machines: [on('flocker', 0), on('shepherd', 1), on('weather-loft', 2, '10101010'), on('shaker', 5, undefined, 'return')],
    });
    expect(new Set(sights(sim))).toEqual(new Set(['scene-pasture', 'scene-meadow+snow']));
  });

  it('pay less in proportion to what is missing', () => {
    const state = stateWith({ phase: 'stage', sectionsPerMinute: 10, machines: [], levels: {} });
    const strip = mainStrip(state);
    for (let i = 0; i < 8; i++) strip.land.grass[i] = 1;
    expect(lookAt(strip, 0)).toMatchObject({ sight: 'scene-meadow', fare: 1 });
    for (let i = 0; i < 4; i++) strip.land.tree[i] = 1;
    expect(lookAt(strip, 0)).toEqual({
      sight: 'scene-wood', fare: 3 * 0.75, cover: { grass: 1, hill: 0, trees: 0.5, houses: 0, sheep: 0, snow: 0 },
      sways: { trees: 0, houses: 0, sheep: 0 }, loose: null, firmShare: 1,
    });
    for (let i = 0; i < 8; i++) strip.land.snow[i] = 1;
    expect(lookAt(strip, 0)).toMatchObject({ sight: 'scene-wood+snow', fare: 3 * 0.75 * SNOW_MULTIPLIER });
    for (let i = 0; i < 8; i++) strip.land.house[i] = strip.land.ground[i] = 1;
    expect(lookAt(strip, 0).sight).toBe('muddle+snow');
  });

  it('count what still sways by half, and name what costs the most', () => {
    const { land } = mainStrip(createState());
    const stand = (thing: 'tree' | 'house' | 'sheep', cells: number, setAt: number) => {
      for (let i = 0; i < 8; i++) [land[thing][i], land[`${thing}SetAt`][i]] = i < cells ? [1, setAt] : [0, 0];
    };
    land.grass.fill(1, 0, 8);
    stand('tree', 8, 100);
    // Grass in full and trees by half. In the tick in which they set, they hold.
    expect(lookAt({ land }, 0, 99)).toMatchObject({ sight: 'scene-wood', fare: 3 * 0.75, cover: { trees: 1 }, sways: { trees: 1 }, loose: 'tree', firmShare: 0.75 });
    expect(lookAt({ land }, 0, 100)).toMatchObject({ fare: 3, sways: { trees: 0 }, loose: null, firmShare: 1 });
    expect(lookAt({ land }, 0)).toMatchObject({ fare: 3, sways: { trees: 0 }, loose: null, firmShare: 1 });

    // Two cells are still a wood, although they count as one.
    stand('tree', 2, 100);
    expect(lookAt({ land }, 0, 0)).toMatchObject({ sight: 'scene-wood', fare: (3 * (1 + 0.125)) / 2, loose: 'tree' });
    // A single one is no part of the scene, so it can cost nothing.
    stand('tree', 1, 100);
    expect(lookAt({ land }, 0, 0)).toMatchObject({ sight: 'scene-meadow', fare: 1, sways: { trees: 0.125 }, loose: null, firmShare: 1 });

    stand('tree', 4, 100);
    stand('house', 6, 100);
    expect(lookAt({ land }, 0, 0).loose).toBe('house');
    stand('house', 6, 0);
    expect(lookAt({ land }, 0, 0).loose).toBe('tree');
    // Nobody sees sheep under snow.
    stand('tree', 0, 0);
    stand('house', 0, 0);
    stand('sheep', 8, 100);
    land.snow.fill(1, 0, 8);
    expect(lookAt({ land }, 0, 0)).toMatchObject({ sight: 'scene-meadow+snow', fare: SNOW_MULTIPLIER, sways: { sheep: 0 }, loose: null });
    land.station[0] = 3;
    expect(lookAt({ land }, 0, 0)).toMatchObject({ sight: 'station', loose: null });
  });

  it('pay more for trees that a mallet has knocked in, if they reach the window soon', () => {
    const seen = (sectionsPerMinute: number, fitting?: string) => {
      const sim = stage([on('flocker', 0), on('planter', 1)], sectionsPerMinute, { ...quick, levels: { ...quick.levels, gearing: 3 } });
      if (fitting) (sim.state.machines[1] as { fitting: string | null }).fitting = fitting;
      roll(sim, 16);
      return of(roll(sim, 2), 'section-seen')[1]!;
    };
    // Seven sections from the Planter to the window.
    expect(seen(24)).toMatchObject({ sight: 'scene-wood', loose: null });
    const [swaying, firm] = [seen(36), seen(36, 'mallet')];
    expect(swaying).toMatchObject({ sight: 'scene-wood', loose: 'tree', cover: firm.cover });
    expect(firm).toMatchObject({ sight: 'scene-wood', loose: null });
    expect(swaying.firmShare).toBeCloseTo((firm.cover.grass + firm.cover.trees / 2) / (firm.cover.grass + firm.cover.trees));
    expect(swaying.paid / firm.paid).toBeCloseTo(swaying.firmShare);
  });

  it('pay half when a scene repeats the one before it, except for bare ground', () => {
    const paid = (pegs: string) => {
      const sim = stage([on('crimper', 0, pegs), on('flocker', 1)]);
      roll(sim, 40);
      return of(roll(sim, 8), 'section-seen').map((e) => [e.sight, e.because, e.paid]);
    };
    // Ten passengers. Meadow pays 1 and downs 2.
    expect(new Set(paid('11111111').map(String))).toEqual(new Set(['scene-downs,repeat,10']));
    expect(paid('11110000').map((e) => e[2]).sort()).toEqual([10, 10, 10, 10, 20, 5, 5, 5]);
    expect(new Set(paid('10101010').map(String))).toEqual(new Set(['scene-downs,fresh,20', 'scene-meadow,fresh,10']));
    const bare = stage([]);
    expect(of(roll(bare, 8), 'section-seen').every((e) => e.because === 'fresh' && e.paid === 2)).toBe(true);
  });

  it('stamps a postcard at the first sight of each scene', () => {
    const sim = stage([on('crimper', 0, '10101010'), on('flocker', 1)]);
    const firsts = of(roll(sim, 60), 'section-seen').filter((e) => e.because === 'first').map((e) => e.sight);
    expect(firsts.sort()).toEqual(['scene-downs', 'scene-meadow']);
    expect([...sim.state.postcards].sort()).toEqual(firsts);
  });

  it('pay for every passenger', () => {
    const seats = (carriage: number) =>
      of(roll(stage([], 10, { levels: { carriage } }), 4), 'section-seen')[0]!.paid;
    expect([0, 1, 2].map(seats)).toEqual([10, 20, 30].map((n) => n * 0.2));
  });

  it('go up by a tenth for every point of the mountains behind, whatever they show', () => {
    const paid = (sight: string, fare: number) => {
      const sim = running({ phase: 'loop', sectionsPerMinute: 10, levels: {}, machines: [on('flocker', 0)] });
      roll(sim, 30);
      Object.assign((sim.state as SimState).strips[1]!, { passed: [sight, ''], fare });
      return of(roll(sim, 1), 'section-seen').find((e) => e.strip === 'near')!.paid;
    };
    expect(paid('scene-meadow', 0)).toBeCloseTo(5);
    expect(paid('scene-meadow', 1)).toBeCloseTo(5 * 1.1);
    expect(paid('scene-downs', 2)).toBeCloseTo(5 * 1.2);
  });
});

describe('the mountains', () => {
  const arrive = (seed: number) => {
    const state = stateWith({ phase: 'undercroft', sectionsPerMinute: 32, machines: [], levels: { gearing: 3, boiler: 4 } }, seed);
    return state.strips.find((strip) => strip.id === 'far')!;
  };
  const hills = (seed: number) => {
    const { ground } = arrive(seed).land;
    return Array.from({ length: ground.length / CELLS_PER_SECTION }, (_, i) => ground.slice(i * CELLS_PER_SECTION, (i + 1) * CELLS_PER_SECTION).every(Boolean));
  };

  it('arrive with old hills on most sections and nothing else, in other places in every game', () => {
    expect(hills(1)).toHaveLength(36);
    for (const seed of [1, 2, 3]) expect(hills(seed).filter(Boolean)).toHaveLength(26);
    expect(new Set([1, 2, 3, 4, 5].map((seed) => hills(seed).map(Number).join(''))).size).toBeGreaterThan(2);
    const { ground, seed: _, ...rest } = arrive(1).land;
    expect(ground.filter((height) => height !== 0)).toHaveLength(26 * CELLS_PER_SECTION);
    expect(Object.values(rest).flat().some((value) => value !== 0)).toBe(false);
  });

  it('are worth nothing to passengers until grass grows on them', () => {
    const after = (mountains: Placed[]) => {
      const sim = running({ phase: 'undercroft', sectionsPerMinute: 32, machines: [], mountains, levels: { gearing: 3, boiler: 4 } });
      const seen = of(roll(sim, 36 * 4 * 2), 'section-seen').filter((event) => event.strip === 'far').slice(-36);
      return new Set(seen.map((event) => event.sight));
    };
    expect(after([])).toEqual(new Set(['bare']));
    expect(after([on('flocker', 0)])).toEqual(new Set(['scene-downs', 'scene-meadow']));
  });
});

describe('memory', () => {
  const layout: Layout = {
    phase: 'loop', sectionsPerMinute: 10, levels: {}, machines: [on('flocker', 0)],
  };

  it('makes the same scene in the same place pay half, on top of half for a repeat', () => {
    const sim = running(layout);
    roll(sim, 58 * 2);
    const seen = of(roll(sim, 58), 'section-seen').filter((e) => e.strip === 'near');
    expect(seen.every((e) => e.because === 'seen-last-lap' && e.share === 0.25)).toBe(true);
    for (const [i, { peg }] of seen.entries()) expect(peg).toBe((seen[0]!.peg + i) % 8);
    // Meadow pays 1, for ten passengers, in front of bare mountains.
    expect(seen[0]!.paid).toBeCloseTo(10 * 0.25 * 1.02, 5);
  });

  it('moves every pattern on by two places a lap, so that pairs of sections are always new', () => {
    const shares = (pegs: string) => {
      const sim = running({ ...layout, levels: { boiler: 4 }, machines: [on('crimper', 0, pegs), on('flocker', 1)] });
      roll(sim, 58 * 3);
      return new Set(of(roll(sim, 58), 'section-seen').filter((e) => e.strip === 'near').map((e) => e.share));
    };
    // Every other one has the same neighbours as ever, but falls on the same places again.
    expect(shares('10101010')).toEqual(new Set([0.5]));
    expect(shares('11001100')).toEqual(new Set([0.5, 1]));
  });

  it('knows a scene again with or without snow', () => {
    const sim = running({ ...layout, levels: { boiler: 4 }, machines: [on('flocker', 0), on('weather-loft', 1, '10101010')] });
    roll(sim, 58 * 3);
    const seen = of(roll(sim, 58), 'section-seen').filter((e) => e.strip === 'near');
    expect(new Set(seen.map((e) => e.sight))).toEqual(new Set(['scene-meadow', 'scene-meadow+snow']));
    expect(new Set(seen.map((e) => e.share))).toEqual(new Set([0.25]));
  });
});

describe('the first minute', () => {
  /** Cranks all the time and places what it can. */
  function firstMinute() {
    const sim = new Simulation(createState(1));
    const times: Record<string, number> = {};
    while (!sim.state.locomotive && sim.state.tick < 5 * 60 * TICKS_PER_SECOND) {
      sim.dispatch({ type: 'crank' });
      for (const [i, kind] of ['crimper', 'flocker'].entries()) {
        if (!sim.state.machines.some((m) => m.kind === kind)) {
          sim.dispatch({ type: 'place', kind, strip: 'near', run: 'stage', bay: 2 + i });
        }
      }
      sim.step();
      for (const event of sim.takeEvents()) {
        const name = event.type === 'unlocked' ? event.id : event.type;
        times[name] ??= sim.state.tick / TICKS_PER_SECOND;
      }
    }
    return { sim, times };
  }

  it('stands still until the crank is pulled, and runs on for a moment after each pull', () => {
    const sim = new Simulation(createState(1));
    sim.fastForward(100);
    expect(mainStrip(sim.state).moved).toBe(0);
    sim.dispatch({ type: 'crank' });
    sim.fastForward(TICKS_PER_SECOND / 2);
    expect(mainStrip(sim.state).moved).toBeGreaterThan(0);
    sim.fastForward(2 * TICKS_PER_SECOND);
    expect(mainStrip(sim.state).moved).toBe(0);
  });

  it('brings the Crimper, the Flocker and the locomotive in that order, within a minute or so', () => {
    const { sim, times } = firstMinute();
    expect(times['first-movement']).toBeLessThan(1);
    expect(times['crimper']).toBeLessThan(15);
    expect(times['flocker']).toBeGreaterThan(times['crimper']!);
    expect(times['locomotive-started']).toBeLessThan(75);
    expect(sim.state.postcards).toEqual(['scene-downs']);
    // From here on the crank does nothing.
    expect(sim.check({ type: 'crank' })).toEqual({ ok: false, reason: 'done' });
  });
});

describe('buying', () => {
  const rich = (machines: Placed[] = [], levels: Layout['levels'] = { boiler: 4 }) =>
    running({ phase: 'loop', sectionsPerMinute: 10, machines, levels }, (state) => { state.money = 1e6; });
  const buy = (kind: string, bay: number, run = 'floor'): Command => ({ type: 'place', kind, strip: 'near', run, bay });

  it('makes each further machine of a kind dearer, and pays the last price back', () => {
    const sim = rich();
    expect(machinePrice(sim.state, 'flocker')).toBe(12);
    sim.dispatch(buy('flocker', 0));
    expect(machinePrice(sim.state, 'flocker')).toBe(16);
    sim.dispatch(buy('flocker', 1));
    expect(sim.state.money).toBe(1e6 - 28);
    sim.dispatch({ type: 'remove', machineId: sim.state.machines[0]!.id });
    sim.dispatch({ type: 'remove', machineId: sim.state.machines[0]!.id });
    expect(sim.state.money).toBe(1e6);
  });

  it.each([['shaker', 'ceiling', 3250], ['shepherd', 'floor', 156], ['planter', 'floor', 260], ['village-press', 'floor', 1170], ['weather-loft', 'floor', 3250]] as const)(
    'gives the first %s away with its unlock, and nothing back for it',
    (kind, run, second) => {
      const sim = rich();
      const remove = () => sim.dispatch({ type: 'remove', machineId: sim.state.machines[0]!.id });
      expect(machinePrice(sim.state, kind)).toBe(0);
      sim.dispatch(buy(kind, 0, run));
      expect(sim.state.money).toBe(1e6);
      expect(machinePrice(sim.state, kind)).toBe(second);
      sim.dispatch(buy(kind, 1, run));
      expect(sim.state.money).toBe(1e6 - second);
      expect(remove()).toEqual({ ok: true });
      expect(sim.state.money).toBe(1e6);
      expect(remove()).toEqual({ ok: true });
      expect(sim.state.money).toBe(1e6);
      expect(machinePrice(sim.state, kind)).toBe(0);
    },
  );

  it.each<[string, Command]>([
    ['money', buy('crimper', 0)],
    ['steam', buy('flocker', 0)],
    ['wrong-way-up', buy('planter', 0, 'ceiling')],
    ['wrong-way-up', buy('shaker', 0, 'floor')],
    ['train', buy('flocker', 4, 'stage')],
    ['no-such-bay', buy('flocker', 0, 'return')],
    ['no-such-bay', buy('flocker', 0, 'inner-wheel')],
    ['taken', buy('flocker', 9)],
    ['invalid', buy('windmill', 0)],
  ])('is refused for %s', (reason, command) => {
    const sim = running(
      { phase: 'undercroft', sectionsPerMinute: 10, levels: {}, machines: [on('crimper', 9, undefined, 'floor')] },
      (state) => {
        state.unlocked.push('shaker');
        state.money = reason === 'money' ? 9 : 1e6;
        // The first boiler has steam for four machines.
        if (reason === 'steam') for (const bay of [6, 7, 8]) state.machines.push({ ...state.machines[0]!, id: 90 + bay, bay });
      },
    );
    expect(sim.dispatch(command)).toEqual({ ok: false, reason });
  });

  it('unlocks one thing after the other', () => {
    const sim = running({ phase: 'stage', sectionsPerMinute: 10, machines: [] }, (state) => {
      state.unlocked = ['crimper', 'flocker'];
      state.money = 1e6;
    });
    expect(sim.dispatch({ type: 'unlock', id: 'planter' })).toEqual({ ok: false, reason: 'locked' });
    const order: string[] = [];
    for (let next = nextUnlock(sim.state); next?.delivered; next = nextUnlock(sim.state)) {
      expect(sim.dispatch({ type: 'unlock', id: next.id })).toEqual({ ok: true });
      order.push(next.id);
    }
    expect(order).toEqual(['shepherd', 'peg-drums', 'planter', 'undercroft', 'village-press', 'mountain-strip']);
    expect(sim.state.strips.map((strip) => strip.id)).toEqual(['near', 'far']);
    // The last sheet stays on until the splice.
    expect(nextUnlock(sim.state)).toMatchObject({ id: 'night-carriage', needs: 'splice', delivered: false });
    expect(sim.dispatch({ type: 'unlock', id: 'night-carriage' })).toEqual({ ok: false, reason: 'locked' });
    mainStrip(sim.state as SimState).roll = 0;
    expect(sim.dispatch({ type: 'splice' })).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'unlock', id: 'night-carriage' })).toEqual({ ok: true });
    // The one after it comes a lap later, with the old land.
    expect(nextUnlock(sim.state)).toMatchObject({ id: 'weather-loft', needs: null, laps: 1, delivered: false });
    expect(sim.dispatch({ type: 'unlock', id: 'weather-loft' })).toEqual({ ok: false, reason: 'locked' });
    roll(sim, 58);
    expect(nextUnlock(sim.state)).toMatchObject({ laps: 0, delivered: true });
    expect(sim.dispatch({ type: 'unlock', id: 'weather-loft' })).toEqual({ ok: true });
    expect(nextUnlock(sim.state)).toBeNull();
  });

  it('sells upgrades step by step, some only after an unlock', () => {
    const sim = running({ phase: 'stage', sectionsPerMinute: 10, machines: [], levels: {} }, (state) => {
      state.money = 1e6;
    });
    expect(sim.dispatch({ type: 'upgrade', id: 'boiler' })).toEqual({ ok: true });
    expect(steam(sim.state)).toEqual({ used: 0, available: 6 });
    expect(sim.dispatch({ type: 'upgrade', id: 'shafts' })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.dispatch({ type: 'upgrade', id: 'carriage' })).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'upgrade', id: 'carriage' })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.dispatch({ type: 'upgrade', id: 'wings' })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('limits speed by gearing, and machines by steam, one each', () => {
    const sim = rich([0, 1, 2, 3].map((bay) => on('crimper', bay, undefined, 'floor')), { gearing: 1 });
    expect(steam(sim.state)).toEqual({ used: 4, available: 4 });
    expect(sim.dispatch(buy('weather-loft', 5))).toEqual({ ok: false, reason: 'steam' });
    expect(sim.dispatch({ type: 'set-speed', sectionsPerMinute: 9 })).toEqual({ ok: false, reason: 'out-of-range' });
    const { fastest } = speedLimits(sim.state);
    expect(sim.dispatch({ type: 'set-speed', sectionsPerMinute: fastest + 1 })).toEqual({ ok: false, reason: 'out-of-range' });
    expect(sim.dispatch({ type: 'set-speed', sectionsPerMinute: fastest })).toEqual({ ok: true });
  });

  it('delivers whatever stands things on the land with every other peg out, on the side that is free', () => {
    const pegs = (sim: Simulation) => sim.state.machines.map((m) => m.pegs.map(Number).join(''));
    const sim = rich([on('planter', 0, '10100000', 'floor')]);
    for (const [i, kind] of ['shepherd', 'village-press', 'planter', 'flocker', 'weather-loft'].entries()) sim.dispatch(buy(kind, 1 + i));
    expect(pegs(sim)).toEqual(['10100000', '01010101', '10101010', '10100000', '11111111', '11111111']);
    // The mountains take turns among themselves.
    sim.dispatch({ type: 'place', kind: 'planter', strip: 'far', run: 'stage', bay: 0 });
    expect(pegs(sim).at(-1)).toBe('10101010');
  });

  it('delivers a machine with the pegs of the last one of its kind on the strip', () => {
    const sim = rich([on('crimper', 0, '11110000', 'floor'), on('crimper', 1, '11000000', 'floor'), on('flocker', 2, '11011011', 'floor')]);
    sim.dispatch(buy('crimper', 3));
    sim.dispatch(buy('flocker', 4));
    sim.dispatch({ type: 'place', kind: 'crimper', strip: 'far', run: 'stage', bay: 0 });
    expect(sim.state.machines.slice(3).map((m) => m.pegs.map(Number).join(''))).toEqual(['11000000', '11011011', '11111111']);
  });

  it('delivers the first of a kind on the side where fewer sections would get a third thing', () => {
    const arrives = (kind: string, machines: Placed[]) => {
      const sim = rich(machines.map((machine) => ({ ...machine, run: 'floor' })));
      sim.dispatch(buy(kind, 9));
      return sim.state.machines.at(-1)!.pegs.map(Number).join('');
    };
    // Hills with sheep on one side, so the Press goes to the other, although sheep and trees leave its usual one free.
    expect(arrives('village-press', [on('crimper', 0, '10101010'), on('shepherd', 1, '10100000'), on('planter', 2, '01010101')])).toBe('01010101');
    expect(arrives('village-press', [on('crimper', 0, '01010101'), on('shepherd', 1, '01010000'), on('planter', 2, '10101010')])).toBe('10101010');
    // Two of a kind are one thing. Nothing is full here, so the side with fewer pegs in use decides.
    expect(arrives('planter', [on('shepherd', 0, '10101010'), on('shepherd', 1, '10101010')])).toBe('01010101');
    expect(arrives('planter', [on('crimper', 0, '10101010')])).toBe('10101010');
  });

  it('swaps two machines when one is moved onto the other, if both can work there', () => {
    const sim = rich([on('flocker', 0, undefined, 'floor'), on('planter', 1, undefined, 'floor'), on('shaker', 1, undefined, 'ceiling')]);
    const [flocker, planter, shaker] = sim.state.machines.map((m) => m.id);
    const spot = (run: string, bay: number) => ({ strip: 'near', run, bay });
    expect(sim.dispatch({ type: 'move', machineId: flocker!, ...spot('floor', 1) })).toEqual({ ok: true });
    expect(sim.state.machines.map((m) => `${m.kind} ${m.run} ${m.bay}`)).toEqual([
      'flocker floor 1', 'planter floor 0', 'shaker ceiling 1',
    ]);
    // The Shaker cannot take the Flocker's place on the floor.
    expect(sim.dispatch({ type: 'move', machineId: flocker!, ...spot('ceiling', 1) })).toEqual({ ok: false, reason: 'wrong-way-up' });
    expect(sim.dispatch({ type: 'move', machineId: planter!, ...spot('ceiling', 5) })).toEqual({ ok: false, reason: 'wrong-way-up' });
    expect(sim.dispatch({ type: 'move', machineId: shaker!, ...spot('ceiling', 5) })).toEqual({ ok: true });
  });
});

describe('fittings', () => {
  /** On the floor, where houses from the last bays meet the inner wheel soon after. */
  const floor = (machines: Placed[], sectionsPerMinute = 10) =>
    running({ phase: 'loop', sectionsPerMinute, machines, levels: { gearing: 3, boiler: 4 } }, (state) => { state.money = 1e6; });
  const at = (kind: string, bay: number, more: Partial<Placed> = {}): Placed => ({ ...on(kind, bay, undefined, 'floor'), ...more });
  const beatsOf = (events: SimEvent[], kind: string) => of(events, 'machine-beat').filter((beat) => beat.kind === kind);

  it.each<[Feel, (cell: Record<LandField, number>) => boolean]>([
    ['clear', (cell) => cell.tree + cell.house + cell.sheep === 0],
    ['taken', (cell) => cell.tree + cell.house + cell.sheep > 0],
    ['hill', (cell) => cell.ground !== 0],
    ['flat', (cell) => cell.ground === 0],
  ])('let a machine that feels for %s work only on such cells, and only where its peg is in', (feels, wanted) => {
    const sim = floor([
      at('crimper', 0, { pegs: '11001100' }), at('flocker', 1), at('planter', 2, { pegs: '10101010' }),
      at('shepherd', 4, { pegs: '11110000', fitting: 'feeler', feels }),
    ]);
    roll(sim, 8);
    const strip = mainStrip(sim.state);
    const outcomes = new Set<string>();
    for (let step = 0; step < 64; step++) {
      const place = bayPlace(strip.path, 'floor', 4)!;
      // The land just before the stroke is what lies one cell before the machine now.
      const slot = slotAt(strip, place - 1);
      const cell = Object.fromEntries(Object.entries(strip.land).map(([field, cells]) => [field, cells[slot]])) as Record<LandField, number>;
      const steps = strip.steps;
      while (strip.steps === steps) sim.step();
      const [beat] = beatsOf(sim.takeEvents(), 'shepherd').slice(-1);
      const peg = pegAt(strip, place) < 4;
      expect(beat!.outcome).toBe(!peg ? 'off' : wanted(cell) ? 'struck' : 'held');
      outcomes.add(beat!.outcome);
    }
    expect([...outcomes].sort()).toEqual(['held', 'off', 'struck']);
  });

  it('let what a mallet knocks in set in half the time', () => {
    const fallen = (fitting: string | null = null) =>
      of(roll(floor([at('flocker', 0), at('village-press', 7, { fitting })], 20), 40), 'thing-fell').filter((e) => e.cause === 'unset').length;
    expect(fallen()).toBeGreaterThan(0);
    expect(fallen('mallet')).toBe(0);
  });

  describe('with a plough', () => {
    const ahead = FITTINGS.get('plough')!.shovesAhead;
    const stood = [at('flocker', 0), at('planter', 1, { pegs: '10101010' })];
    const ploughed = (pace: number) => floor([...stood, at('crimper', 2, { pegs: '11000000', fitting: 'plough' })], pace);

    it('let a Crimper press hills only where its peg is in, and shove off what stands there ahead of itself', () => {
      const sim = ploughed(10);
      const [, , crimper] = sim.state.machines;
      expect(worksWithoutPeg(crimper!)).toBe(false);
      expect(worksWithoutPeg({ kind: 'crimper', fitting: null })).toBe(true);
      const place = bayPlace(mainStrip(sim.state).path, 'floor', 2)!;
      const events = roll(sim, 16);
      const fell = of(events, 'thing-fell');
      expect(fell.length).toBeGreaterThan(0);
      for (const event of fell) expect(event).toMatchObject({ thing: 'tree', cause: 'shaken', place: place - ahead, onto: 'net', at: 2 });
      const strip = mainStrip(sim.state);
      for (let back = 0; back < 64; back++) {
        const slot = slotAt(strip, place + back);
        const peg = pegAt(strip, place + back);
        // A hill and nothing else under the two pegs, and trees and grass as they were elsewhere.
        const { ground, grass, tree } = { ground: strip.land.ground[slot]! > 0, grass: strip.land.grass[slot], tree: strip.land.tree[slot] };
        expect({ ground, grass, tree }).toEqual(peg < 2 ? { ground: true, grass: 0, tree: 0 } : { ground: false, grass: 1, tree: peg % 2 === 0 ? 1 : 0 });
      }
      expect(new Set(beatsOf(events, 'crimper').map((beat) => beat.outcome))).toEqual(new Set(['struck', 'off']));
    });

    it('clear the land without a stroke, and lift over what stands behind the blade already', () => {
      const sim = running({ phase: 'loop', sectionsPerMinute: 32, machines: [on('crimper', 2, '11111111', 'ceiling')], levels: { gearing: 3 } }, (state) => {
        const { land } = mainStrip(state);
        land.grass.fill(1);
        land.house.fill(1);
        state.money = 1e6;
      });
      const [crimper] = sim.state.machines;
      expect(sim.dispatch({ type: 'fit', machineId: crimper!.id, id: 'plough' })).toEqual({ ok: true });
      const strip = mainStrip(sim.state);
      const place = bayPlace(strip.path, 'ceiling', 2)!;
      // What it drops falls onto land where houses stand already, straight below the blade.
      const { x } = pathPoints(strip.path)[place - ahead]!;
      const events = roll(sim, 6);
      const fell = of(events, 'thing-fell');
      const [first] = fell;
      expect(first).toMatchObject({ thing: 'house', place: place - ahead, onto: 'boards' });
      expect(pathPoints(strip.path)[first!.at + 1]!.x).toBeCloseTo(x);
      const beats = beatsOf(events, 'crimper').map((beat) => beat.outcome);
      expect(fell).toHaveLength(beats.length);
      expect(beats.slice(0, ahead)).toEqual(Array(ahead).fill('spared'));
      // The belt is faster than the Crimper, so some cells stay as they are, but bare.
      expect(new Set(beats.slice(ahead))).toEqual(new Set(['struck', 'busy']));
    });

    it('shove things off a loop in its first bay as well, where the blade stands on the last cell', () => {
      for (const [strip, run] of [['near', 'floor'], ['far', 'stage']] as const) {
        const sim = running({ phase: 'loop', sectionsPerMinute: 20, machines: [], levels: { gearing: 3 } }, (state) => {
          for (const { land } of state.strips) for (const field of ['grass', 'tree', 'house', 'sheep'] as const) land[field].fill(1);
          state.money = 1e6;
        });
        expect(sim.dispatch({ type: 'place', kind: 'crimper', strip, run, bay: 0 })).toEqual({ ok: true });
        expect(sim.dispatch({ type: 'fit', machineId: sim.state.machines[0]!.id, id: 'plough' })).toEqual({ ok: true });
        const belt = sim.state.strips.find(({ id }) => id === strip)!;
        expect(bayPlace(belt.path, run, 0)! - ahead).toBe(-1);
        const fell = of(roll(sim, 6), 'thing-fell');
        expect(new Set(fell.map(({ thing }) => thing))).toEqual(new Set(['tree', 'house', 'sheep']));
        for (const { place } of fell) expect(place).toBe(cellCount(belt) - 1);
      }
    });
  });

  it('let a Shaker with a felt take off what stands, and leave hill, grass and snow', () => {
    const sim = running({ phase: 'loop', sectionsPerMinute: 10, machines: [on('shaker', 5, undefined, 'return')], levels: {} }, (state) => {
      const { land } = mainStrip(state);
      for (const field of ['ground', 'grass', 'snow', 'house'] as const) land[field].fill(1);
      land.house.fill(0, 0, land.house.length / 2);
      state.money = 1e6;
    });
    const [shaker] = sim.state.machines;
    expect(sim.dispatch({ type: 'fit', machineId: shaker!.id, id: 'felt' })).toEqual({ ok: true });
    const lap = cellCount(mainStrip(sim.state)) / CELLS_PER_SECTION;
    const outcomes = new Set(of(roll(sim, lap), 'machine-beat').map((beat) => beat.outcome));
    const { land } = mainStrip(sim.state);
    expect(outcomes).toEqual(new Set(['struck', 'spared']));
    expect(land.house.some((house) => house !== 0)).toBe(false);
    expect(land.grass.every((grass) => grass === 1) && land.ground.every((height) => height === 1)).toBe(true);
  });

  it('cost more for each of a kind, and pay the last price back when taken off, swapped or removed', () => {
    const sim = floor([at('planter', 0), at('planter', 1), at('planter', 2)]);
    const [a, b, c] = sim.state.machines.map((machine) => machine.id) as [number, number, number];
    const { price } = FITTINGS.get('mallet')!;
    const fit = (machineId: number, id: string | null) => expect(sim.dispatch({ type: 'fit', machineId, id })).toEqual({ ok: true });
    fit(a, 'mallet');
    fit(b, 'mallet');
    expect(sim.state.money).toBe(1e6 - price - price * 1.3);
    expect(fittingPrice(sim.state, 'mallet')).toBe(Math.round(price * 1.3 * 1.3));
    expect(of(sim.takeEvents(), 'fitted')).toEqual([a, b].map((machineId) => ({ type: 'fitted', machineId, kind: 'planter', id: 'mallet' })));
    fit(b, null);
    expect(sim.state.money).toBe(1e6 - price);
    fit(a, 'feeler');
    expect(sim.state.money).toBe(1e6 - FITTINGS.get('feeler')!.price);
    fit(c, 'mallet');
    // The Planter itself pays back what the last of three costs.
    const last = Math.round(200 * 1.3 * 1.3);
    expect(machineRefund(sim.state, sim.state.machines[2]!)).toBe(last + price);
    sim.dispatch({ type: 'remove', machineId: c });
    expect(sim.state.money).toBe(1e6 - FITTINGS.get('feeler')!.price + last);
  });

  it('can be swapped for as much as the old one pays back', () => {
    const sim = floor([at('planter', 0, { fitting: 'mallet' })]);
    (sim.state as SimState).money = FITTINGS.get('feeler')!.price - FITTINGS.get('mallet')!.price;
    const machineId = sim.state.machines[0]!.id;
    expect(sim.dispatch({ type: 'fit', machineId, id: 'feeler' })).toEqual({ ok: true });
    expect(sim.state.money).toBe(0);
  });

  it('go along when the machine moves, and a feeler is set for free', () => {
    const sim = floor([at('planter', 0, { fitting: 'feeler' })]);
    const machineId = sim.state.machines[0]!.id;
    const { money } = sim.state;
    expect(sim.dispatch({ type: 'set-feeler', machineId, feels: 'hill' })).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'move', machineId, strip: 'near', run: 'floor', bay: 5 })).toEqual({ ok: true });
    expect(sim.state.machines[0]).toMatchObject({ bay: 5, fitting: 'feeler', feels: 'hill' });
    expect(sim.state.money).toBe(money);
    expect(of(sim.takeEvents(), 'feeler-set')).toEqual([{ type: 'feeler-set', machineId, kind: 'planter', feels: 'hill' }]);
  });

  it.each<[string, string, Command]>([
    ['invalid', 'a fitting that does not exist', { type: 'fit', machineId: 0, id: 'wings' }],
    ['invalid', 'a machine that cannot carry it', { type: 'fit', machineId: 0, id: 'mallet' }],
    ['invalid', 'a machine that does not exist', { type: 'fit', machineId: 99, id: 'feeler' }],
    ['done', 'what it carries already', { type: 'fit', machineId: 1, id: 'feeler' }],
    ['done', 'taking off nothing', { type: 'fit', machineId: 0, id: null }],
    ['money', 'too little money', { type: 'fit', machineId: 0, id: 'feeler' }],
    ['invalid', 'setting a feeler that is not there', { type: 'set-feeler', machineId: 0, feels: 'hill' }],
    ['invalid', 'a setting that does not exist', { type: 'set-feeler', machineId: 1, feels: 'warm' as Feel }],
  ])('are refused as %s for %s', (reason, _, command) => {
    const sim = floor([at('flocker', 0), at('planter', 1, { fitting: 'feeler' })]);
    (sim.state as SimState).money = 0;
    const { machineId } = command as { machineId: number };
    expect(sim.dispatch({ ...command, machineId: sim.state.machines[machineId]?.id ?? 999 } as Command)).toEqual({ ok: false, reason });
  });

  it('are listed for a kind of machine with their price and what they still need', () => {
    const early = running({ phase: 'stage', sectionsPerMinute: 10, machines: [on('planter', 0)] }, (state) => { state.money = 1e6; });
    const needs = (sim: Simulation, kind: string) => fittingsFor(sim.state, kind).map((fitting) => [fitting.id, fitting.needs]);
    expect(needs(early, 'planter')).toEqual([['mallet', 'undercroft'], ['feeler', 'mountain-strip']]);
    expect(early.dispatch({ type: 'fit', machineId: early.state.machines[0]!.id, id: 'mallet' })).toEqual({ ok: false, reason: 'locked' });
    expect(needs(early, 'crimper')).toEqual([['plough', 'weather-loft']]);
    expect(needs(floor([]), 'shaker')).toEqual([['feeler', null], ['felt', null]]);
    expect(fittingsFor(early.state, 'planter')[0]!.price).toBe(FITTINGS.get('mallet')!.price);
  });
});

describe('shafts', () => {
  const works = (machines: Placed[], levels: Layout['levels'], extra: Partial<Layout> = {}) =>
    running({ phase: 'loop', sectionsPerMinute: 32, machines, levels: { gearing: 3, ...levels }, ...extra }, (state) => { state.money = 1e6; });
  const turn = (run: string, fast = true): Command => ({ type: 'set-shaft', run, fast });
  const refused = (reason: string) => ({ ok: false, reason });

  it('give every machine on a fast run twice its pace, and no other', () => {
    const sim = works([on('flocker', 3, undefined, 'floor'), on('flocker', 0)], { boiler: 4, shafts: 1 }, {
      fast: ['floor'], mountains: [on('flocker', 0)],
    });
    const pace = (run: string, strip = 'near') => machinePace(sim.state, 'flocker', { strip, run });
    // A Flocker covers 16 sections a minute.
    expect([pace('floor'), pace('stage'), pace('stage', 'far')]).toEqual([32, 16, 16]);
    roll(sim, 8);
    const beats = of(roll(sim, 30), 'machine-beat').filter((beat) => beat.strip === 'near' && beat.run === 'floor');
    expect(beats.some((beat) => beat.outcome === 'busy')).toBe(false);
  });

  it('take hold when the next section begins, wherever it is', () => {
    const sim = works([on('flocker', 3, undefined, 'floor')], { boiler: 4, shafts: 2 });
    const main = mainStrip(sim.state);
    const atBay = (run: string) => cellNumber(main, bayPlace(main.path, run, 0)!) % CELLS_PER_SECTION;
    roll(sim, 5 + 3 / CELLS_PER_SECTION);
    expect(sim.dispatch(turn('floor'))).toEqual({ ok: true });
    expect(sim.dispatch(turn('return'))).toEqual({ ok: true });
    // Changed back in time, so nothing comes of it.
    expect(sim.dispatch(turn('return', false))).toEqual({ ok: true });
    expect(sim.takeEvents().filter((event) => event.type === 'shaft-set')).toHaveLength(3);
    expect(sim.state.shafts.floor).toEqual({ setFast: true, fast: false });
    const events: SimEvent[] = [];
    while (!sim.state.shafts.floor.fast) {
      sim.step();
      events.push(...sim.takeEvents());
    }
    expect(of(events, 'shaft-changed')).toEqual([{ type: 'shaft-changed', run: 'floor', fast: true }]);
    expect(['stage', 'ceiling', 'floor', 'return'].map(atBay)).toEqual([0, 0, 0, 0]);
    expect(of(events, 'machine-beat').filter((beat) => beat.strip === 'near').length).toBeLessThanOrEqual(CELLS_PER_SECTION);
  });

  it('cost no steam', () => {
    const sim = works([on('flocker', 0, undefined, 'floor'), on('flocker', 1, undefined, 'floor')], { shafts: 1 });
    const before = steam(sim.state);
    expect(sim.dispatch(turn('floor'))).toEqual({ ok: true });
    expect(steam(sim.state)).toEqual(before);
  });

  it('are fast on as many runs as have been bought, and can be changed about', () => {
    const none = works([], { boiler: 4 });
    expect(none.dispatch(turn('floor'))).toEqual(refused('locked'));
    const sim = works([], { boiler: 4, shafts: 1 });
    expect(sim.dispatch(turn('floor'))).toEqual({ ok: true });
    expect(sim.dispatch(turn('floor'))).toEqual(refused('done'));
    expect(sim.dispatch(turn('ceiling'))).toEqual(refused('shafts'));
    expect(sim.dispatch(turn('floor', false))).toEqual({ ok: true });
    expect(sim.dispatch(turn('ceiling'))).toEqual({ ok: true });
    expect(fastRuns(sim.state)).toEqual({ used: 1, available: 1 });
    expect(sim.state.money).toBe(1e6);
    // There is no return run before the splice.
    const open = running({ phase: 'undercroft', sectionsPerMinute: 10, machines: [], levels: { shafts: 1 } });
    expect(open.dispatch(turn('return'))).toEqual(refused('locked'));
  });
});

describe('the Undercroft', () => {
  it('goes in before the stage and leaves the land there as it is, pegs and all', () => {
    const sim = running({ phase: 'stage', sectionsPerMinute: 10, levels: {}, machines: [on('crimper', 0, '11010010'), on('flocker', 1)] }, (state) => {
      state.unlocked = state.unlocked.filter((id) => id !== 'undercroft');
      state.money = 1e6;
    });
    roll(sim, 41);
    const read = () => {
      const strip = mainStrip(sim.state);
      const start = bayPlace(strip.path, 'stage', 0)!;
      return Array.from({ length: 70 }, (_, i) => {
        const slot = slotAt(strip, start + 8 + i);
        return [strip.land.ground[slot], strip.land.grass[slot], strip.land.seed[slot]];
      });
    };
    const before = read();
    expect(sim.dispatch({ type: 'unlock', id: 'undercroft' })).toEqual({ ok: true });
    expect(read()).toEqual(before);
    // The pattern goes on without a jump.
    const beats = of(roll(sim, 20), 'machine-beat').filter((beat) => beat.kind === 'crimper');
    expect(beats.length).toBe(160);
    expect(mainStrip(sim.state).land.seed.every((seed) => seed > 0)).toBe(true);
  });
});

describe('the roll and the splice', () => {
  const layout: Layout = { phase: 'undercroft', sectionsPerMinute: 20, levels: { gearing: 3, boiler: 4 }, machines: [on('flocker', 0)] };
  const withRoll = (share: number) => {
    const state = stateWith(layout);
    mainStrip(state).roll = Math.round(rollCells(state) * share);
    return new Simulation(state);
  };

  it('rings twice, then splices by itself when the roll is empty, and the belt never stops', () => {
    const sim = withRoll(0.26);
    expect(sim.check({ type: 'splice' })).toEqual({ ok: false, reason: 'locked' });
    const events: SimEvent[] = [];
    while (!mainStrip(sim.state).joined) {
      sim.step();
      expect(mainStrip(sim.state).moved).toBeGreaterThan(0);
      events.push(...sim.takeEvents());
    }
    expect(of(events, 'roll-low').map((e) => e.warning)).toEqual([1, 2]);
    expect(events.filter((e) => ['spliced', 'unlocked'].includes(e.type)).map((e) => ('id' in e ? e.id : e.type))).toEqual([
      'spliced', 'splice', 'shaker',
    ]);
    expect(cellCount(mainStrip(sim.state))).toBe(58 * CELLS_PER_SECTION);
  });

  it('can be done early, from the first bell on', () => {
    const sim = withRoll(0.25);
    expect(sim.dispatch({ type: 'splice' })).toEqual({ ok: true });
    expect(sim.check({ type: 'splice' })).toEqual({ ok: false, reason: 'done' });
  });

  it('pays double for one lap and forgets what passengers have seen', () => {
    const sim = withRoll(0.2);
    sim.dispatch({ type: 'set-speed', sectionsPerMinute: 10 });
    roll(sim, 60);
    const usual = of(roll(sim, 1), 'section-seen').find((e) => e.strip === 'near')!.paid;
    sim.dispatch({ type: 'splice' });
    const lap = of(roll(sim, 58), 'section-seen').filter((e) => e.strip === 'near');
    expect(lap[2]!.paid).toBeCloseTo(usual * 2, 5);
    expect(lap.some((e) => e.because.startsWith('seen'))).toBe(false);
    const second = of(roll(sim, 58), 'section-seen').filter((e) => e.strip === 'near');
    expect(second[2]!.paid).toBeLessThan(usual);
  });

  it('opens the Undercroft for whoever has not, so that nobody gets stuck', () => {
    const state = stateWith({ phase: 'stage', sectionsPerMinute: 20, levels: { gearing: 3 }, machines: [on('flocker', 0)] });
    mainStrip(state).roll = 3;
    const sim = new Simulation(state);
    roll(sim, 60);
    expect(mainStrip(sim.state).joined).toBe(true);
    expect(sim.check({ type: 'place', kind: 'flocker', strip: 'near', run: 'floor', bay: 0 })).toEqual({ ok: true });
  });

  it('offers the station two laps later, and not before the Weather Loft', () => {
    const afterLaps = (laps: number, loft: boolean) => {
      const sim = withRoll(0.2);
      const state = sim.state as SimState;
      sim.dispatch({ type: 'splice' });
      if (loft) state.unlocked.push('weather-loft');
      state.splicedAt -= laps * cellCount(mainStrip(state));
      return sim;
    };
    const part = { type: 'build-station-part' } as const;
    expect(afterLaps(2, false).check(part)).toEqual({ ok: false, reason: 'locked' });
    expect(afterLaps(2, true).check(part)).toEqual({ ok: false, reason: 'money' });
    const sim = afterLaps(1, true);
    roll(sim, 57);
    expect(sim.check(part)).toEqual({ ok: false, reason: 'locked' });
    roll(sim, 1);
    expect(sim.check(part)).toEqual({ ok: false, reason: 'money' });
  });
});

describe('time away', () => {
  const layout: Layout = { phase: 'stage', sectionsPerMinute: 10, levels: {}, machines: [on('flocker', 0)] };

  it.each([
    // A minute pays ten sections of meadow at half fare, for ten passengers: 50.
    [59, 0],
    [60, 50 * 0.2],
    [600, 50 * 10 * 0.2],
    [50 * 60, 50 * 10],
    [1e7, 50 * 10],
  ])('of %i seconds pays %f and changes nothing else', (seconds, paid) => {
    const sim = running(layout);
    roll(sim, 60);
    sim.takeEvents();
    const { money, ...before } = structuredClone(sim.state) as SimState;
    sim.dispatch({ type: 'time-away', seconds });
    const { money: after, ...rest } = sim.state;
    expect(after - money).toBeCloseTo(paid, 5);
    expect(rest).toEqual(before);
    expect(of(sim.takeEvents(), 'time-away-paid')).toHaveLength(paid > 0 ? 1 : 0);
  });

  it('counts the time not yet played as unpaid', () => {
    const sim = running(layout);
    // One section of bare ground, which pays 2.
    sim.fastForward(6 * TICKS_PER_SECOND);
    const { money } = sim.state;
    sim.dispatch({ type: 'time-away', seconds: 300 });
    expect(sim.state.money - money).toBeCloseTo((2 / 60) * 300 * 0.2, 5);
  });
});

it('knows every scene in the manifest by what stands on the grass', () => {
  const fields = { hill: 'ground', trees: 'tree', houses: 'house', sheep: 'sheep' } as const;
  for (const { id, design } of manifest.filter((entry) => entry.id.startsWith('scene-'))) {
    const strip = mainStrip(createState());
    const { land } = structuredClone(strip) as SimState['strips'][number];
    const section = sectionOf(slotAt(strip, 0));
    const { shows, fare } = design as unknown as { shows: string[]; fare: number };
    for (let i = 0; i < CELLS_PER_SECTION; i++) {
      land.grass[section * CELLS_PER_SECTION + i] = 1;
      for (const thing of shows) if (thing !== 'grass') land[fields[thing as keyof typeof fields]][section * CELLS_PER_SECTION + i] = 1;
    }
    expect(lookAt({ ...strip, land }, section)).toMatchObject({ sight: id, fare });
  }
});
