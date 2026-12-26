/** The night carriage. "The night carriage" in docs/technical.md. */
import { describe, expect, it } from 'vitest';
import { MAIN, STATION, Simulation, createState, nightBays, readSave, stateWith, writeSave } from './index.ts';
import type { Command, NightSeen, Placed, SectionSeen, SimState } from './index.ts';
import { STATE_VERSION, TICKS_PER_SECOND } from './types.ts';

/** Sections a minute, slow enough for every machine to keep up. */
const SPEED = 12;
const SECTION_TICKS = (60 / SPEED) * TICKS_PER_SECOND;
const meadows: Placed = { kind: 'flocker', run: 'floor', bay: 2 };
/** Takes everything off on the way home, before the carriage. */
const shaker: Placed = { kind: 'shaker', run: 'return', bay: 9 };
const loop = (night: number | undefined, machines = [meadows], stationParts = 0) =>
  new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: SPEED, machines, stationParts, ...(night !== undefined && { night }) }));
/** Sections in a lap. */
const LAP = loop(undefined).state.strips[0]!.seenLast.length;
const answer = (sim: Simulation, command: Command) => {
  const result = sim.dispatch(command);
  return result.ok ? 'ok' : result.reason;
};

/** What passengers see, by day and by night, while so many sections pass. */
function watch(sim: Simulation, sections: number): { day: SectionSeen[]; night: NightSeen[] } {
  sim.takeEvents();
  const day: SectionSeen[] = [];
  const night: NightSeen[] = [];
  for (let i = 0; i < sections * SECTION_TICKS; i++) {
    sim.step();
    for (const event of sim.takeEvents()) {
      if (event.type === 'section-seen' && event.strip === MAIN) day.push(event);
      if (event.type === 'night-seen') night.push(event);
    }
  }
  return { day, night };
}
const settled = (sim: Simulation) => {
  sim.fastForward(3 * LAP * SECTION_TICKS);
  return watch(sim, LAP);
};
const total = (events: { paid: number }[]) => events.reduce((sum, { paid }) => sum + paid, 0);

describe('the night carriage', () => {
  it('shows its passengers every section once a lap, and they pay for it', () => {
    const sim = loop(8);
    sim.fastForward(3 * LAP * SECTION_TICKS);
    const before = sim.state.money;
    const { day, night } = watch(sim, LAP);
    expect(night).toHaveLength(LAP);
    expect(total(night)).toBeGreaterThan(0);
    expect(sim.state.money - before).toBeCloseTo(total(day) + total(night), 5);
  });

  it('pays a quarter where nothing has changed since the window and every section is alike', () => {
    const { night } = settled(loop(8));
    expect(new Set(night.map(({ share }) => share))).toEqual(new Set([0.25]));
    expect(night.every(({ because, sight, last }) => because === 'seen-last-lap' && sight === last)).toBe(true);
  });

  it('makes a place new again for the day if it looked different by night', () => {
    const both = settled(loop(1, [meadows, shaker]));
    const without = settled(loop(undefined, [meadows, shaker]));
    expect(total(both.day) / total(without.day)).toBeCloseTo(2);
    expect(both.day.every(({ sight, last, because }) => sight !== 'bare' && last === 'bare' && because !== 'seen-last-lap')).toBe(true);
    expect(both.night.every(({ sight, last, because }) => sight === 'bare' && last !== 'bare' && because === 'fresh')).toBe(true);
  });

  it('pays the full fare for the station, day and night', () => {
    const { night } = settled(loop(4, [meadows], 3));
    expect(night.filter(({ sight }) => sight === STATION)).toMatchObject([{ because: 'fresh', share: 1 }]);
  });

  it('compares with the section that its passengers saw before, also after a move', () => {
    const sim = loop(8);
    sim.fastForward(3 * LAP * SECTION_TICKS);
    expect(answer(sim, { type: 'hang-night', bay: 1 })).toBe('ok');
    expect(watch(sim, 1).night).toMatchObject([{ share: 0.25 }]);
  });
});

describe('hanging the night carriage', () => {
  it('is done by the crane when it is bought, as near to its usual place as there is room', () => {
    const bought = (returnBays: number[]) => {
      const sim = loop(undefined, returnBays.map((bay) => ({ kind: 'flocker', run: 'return', bay })));
      const state = sim.state as SimState;
      state.unlocked = state.unlocked.filter((id) => id !== 'night-carriage');
      const money = answer(sim, { type: 'unlock', id: 'night-carriage' });
      state.money = 1e6;
      return [money, answer(sim, { type: 'unlock', id: 'night-carriage' }), sim.state.night];
    };
    expect(bought([])).toEqual(['money', 'ok', 7]);
    // Of two places equally near, the one by the Great Wheel.
    expect(bought([6])).toEqual(['money', 'ok', 8]);
    expect(bought([8])).toEqual(['money', 'ok', 6]);
    expect(bought([4, 8])).toEqual(['money', 'ok', 6]);
    expect(bought([3, 7])).toEqual(['money', 'ok', 5]);
    expect(bought([2, 5, 8])).toEqual(['money', 'taken', null]);
  });

  it('is refused before there is one', () => {
    expect(answer(new Simulation(createState()), { type: 'hang-night', bay: 4 })).toBe('locked');
    expect(answer(loop(undefined), { type: 'hang-night', bay: 4 })).toBe('locked');
  });

  it('takes three bays, where no machine can be placed or moved', () => {
    const sim = loop(4);
    expect(nightBays(4)).toEqual([3, 4, 5]);
    const at = (bay: number) => ({ strip: MAIN, run: 'return', bay });
    expect([2, 3, 4, 5, 6].map((bay) => answer(sim, { type: 'place', kind: 'flocker', ...at(bay) }))).toEqual(['money', 'train', 'train', 'train', 'money']);
    const machineId = sim.state.machines[0]!.id;
    expect([3, 5, 6].map((bay) => answer(sim, { type: 'move', machineId, ...at(bay) }))).toEqual(['train', 'train', 'ok']);
  });

  it('moves to any three free bays, for free', () => {
    const sim = loop(4, [meadows, { ...shaker, bay: 7 }]);
    expect([0, 9, 1.5, 6, 8, 4].map((bay) => answer(sim, { type: 'hang-night', bay })))
      .toEqual(['no-such-bay', 'no-such-bay', 'no-such-bay', 'taken', 'taken', 'done']);
    expect(answer(sim, { type: 'hang-night', bay: 1 })).toBe('ok');
    expect(sim.takeEvents()).toEqual([{ type: 'night-hung', bay: 1 }]);
    expect(sim.state).toMatchObject({ night: 1, money: 0 });
  });

  it('is over when the run is', () => {
    const sim = loop(4);
    expect(answer(sim, { type: 'begin-again' })).toBe('ok');
    expect(sim.state).toMatchObject({ night: null, nightPassed: '' });
  });
});

describe('a save with the night carriage', () => {
  const save = (change: (state: SimState) => void, version = STATE_VERSION) => {
    const sim = loop(4, [meadows, shaker]);
    sim.fastForward(LAP * SECTION_TICKS);
    const saved = JSON.parse(writeSave(sim.state)) as { version: number; state: SimState };
    change(saved.state);
    return readSave(JSON.stringify({ ...saved, version }));
  };

  it('opens again as it was', () => {
    const sim = loop(4, [meadows, shaker]);
    sim.fastForward(LAP * SECTION_TICKS);
    expect(readSave(writeSave(sim.state))).toEqual({ ok: true, state: sim.state });
    expect(sim.state.nightPassed).toBe('bare');
  });

  it.each<[string, (state: SimState) => void]>([
    ['where it cannot hang', (state) => { state.night = 9; }],
    ['where a machine stands', (state) => { state.night = 8; }],
    ['in no bay at all', (state) => { state.night = 'four' as unknown as number; }],
    ['with passengers who saw a number', (state) => { state.nightPassed = 3 as unknown as string; }],
    ['under a belt that never comes home', (state) => { Object.assign(state, { ...stateWith({ phase: 'undercroft', sectionsPerMinute: 10, machines: [] }), night: 4 }); }],
  ])('is damaged if it hangs %s', (_, change) => {
    expect(save(change)).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('opens without one if it is from before there were any', () => {
    const loaded = save((state) => {
      delete (state as Partial<SimState>).night;
      delete (state as Partial<SimState>).nightPassed;
    }, 10);
    expect(loaded).toMatchObject({ ok: true, state: { night: null, nightPassed: '' } });
  });
});
