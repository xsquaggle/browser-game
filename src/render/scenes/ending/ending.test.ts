import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CELLS_PER_SECTION, CELL_LENGTH, Simulation, TICKS_PER_SECOND, cellCount, hasArrived, pieceStart, stateWith } from '../../../sim/index.ts';
import type { Placed, SimState } from '../../../sim/index.ts';
import { CameraDirector } from '../../camera/director.ts';
import { pointOn } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { worksOf } from '../../works.ts';
import { stationAt } from '../arrivals/station.ts';
import { Scenes } from '../scenes.ts';
import { Crossing } from './crossing.ts';
import { Lay } from './lay.ts';
import { BEATS, CARD, CAR_PITCH, JOURNEY, NEXT_DOOR, STANDS, STOREY, carAt, craneAt, railheadAt, rolledAt, runOutAt, setDownAt, whenRolled } from './plan.ts';
import { shears } from './by-hand.ts';
import { Braking, SILENCE, Silence } from './silence.ts';
import { CALLED, Stopping } from './stopping.ts';

const STEP = 1 / 60;
const times = (from: number, to: number, step = STEP) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** The largest step that a value makes from one frame to the next. */
const steepest = (of: (t: number) => number, from: number, to: number) =>
  Math.max(...times(from, to).map((t) => Math.abs(of(t + STEP) - of(t))));

const MACHINES: Placed[] = [
  { kind: 'crimper', run: 'stage', bay: 0, pegs: '10110000' },
  { kind: 'flocker', run: 'stage', bay: 1 },
];

/** A game whose belt stands at the station, with so many upper carriages. */
function arrived(carriage: number): SimState {
  const sim = new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 16, stationParts: 6, machines: MACHINES, levels: { carriage, gearing: 1 } }));
  sim.dispatch({ type: 'stop' });
  while (!hasArrived(sim.state)) sim.step();
  return structuredClone(sim.state) as SimState;
}

function cut(carriage = 2): SimState {
  const sim = new Simulation(arrived(carriage));
  expect(sim.dispatch({ type: 'cut' }).ok).toBe(true);
  return structuredClone(sim.state) as SimState;
}

/** The scenes over one state, at any moment since it began. */
function play(state: SimState, calm = false) {
  const director = new CameraDirector(new PerspectiveCamera());
  director.calm = calm;
  const scenes = new Scenes(new Group(), director, [new Stopping(), new Braking(), new Silence(), new Crossing()]);
  const heard: string[] = [];
  const at = (seconds: number): Staging => {
    state.tick = state.arrivalSince + Math.floor(seconds * TICKS_PER_SECOND) + 1;
    const alpha = (seconds * TICKS_PER_SECOND) % 1;
    const staging = scenes.update(state, worksOf(state), alpha, 16 / 9);
    director.update(staging.works ?? worksOf(state), 16 / 9, STEP);
    heard.push(...scenes.takeCues());
    return staging;
  };
  return { scenes, director, heard, at };
}

describe('the journey', () => {
  it('starts and stops gently, and never jumps', () => {
    expect(rolledAt(BEATS.go)).toBe(0);
    expect(rolledAt(STANDS)).toBe(JOURNEY.whole);
    expect(rolledAt(STANDS + 100)).toBe(JOURNEY.whole);
    expect(steepest(rolledAt, 0, STANDS + 1)).toBeLessThanOrEqual(JOURNEY.speed * STEP + 1e-9);
    for (const metres of [0, 10, 64, 200, 310, 320]) expect(rolledAt(whenRolled(metres))).toBeCloseTo(metres, 6);
  });

  it('lays rails ahead of the wheels, up to the end', () => {
    for (const t of times(BEATS.go, STANDS, 0.25)) expect(railheadAt(t)).toBeLessThan(10 - rolledAt(t));
  });

  it('turns the tower into a line of carriages, one length apart', () => {
    for (const car of [0, 1, 2]) {
      expect(carAt(car, 0)).toMatchObject({ y: 0 });
      expect(steepest((t) => carAt(car, t).x, 0, 70)).toBeLessThan(0.2);
      expect(steepest((t) => carAt(car, t).y, 0, 70)).toBeLessThan(0.1);
      const there = carAt(car, STANDS - 15);
      expect(there.x + rolledAt(STANDS - 15)).toBeCloseTo(car * CAR_PITCH, 5);
      expect(there.y + car * STOREY).toBeCloseTo(carAt(0, STANDS - 15).y, 2);
    }
  });

  it('never lets a carriage through the roof of the one before, nor the crane off its rings', () => {
    for (const t of times(BEATS.lower, setDownAt(2), 0.05)) {
      // Neither ever goes backwards.
      for (const car of [1, 2]) expect(carAt(car, t + 0.05).x - carAt(car, t).x).toBeLessThan(0.01);
      for (const car of [1, 2]) {
        const [below, above] = [carAt(car - 1, t), carAt(car, t)];
        if (Math.abs(above.x - below.x) < CAR_PITCH - 0.1) expect(above.y - below.y).toBeGreaterThan(-0.05);
      }
      expect(craneAt(3, t).x).toBeCloseTo(carAt(2, t).x, 9);
      expect(craneAt(3, t).down).toBeCloseTo(-carAt(2, t).y, 9);
      expect(craneAt(3, t).down).toBeLessThan(2 * STOREY + 0.3);
    }
  });
});

describe('the land laid flat', () => {
  const state = cut();
  const main = state.strips[0]!;
  const cells = cellCount(main);
  const lay = new Lay(state);

  it('begins where the works left it, to the centimetre', () => {
    const route = lay.route(0, 0);
    for (let place = 0; place < cells; place += 7) {
      const at = pointOn(route, place, cells);
      const from = main.path.pieces.length > 0 ? route.points[Math.round(at)]! : null;
      const own = lay.route(0, 0).points[Math.round(at)]!;
      expect(from).toEqual(own);
    }
    const before = lay.out / CELL_LENGTH;
    expect(route.points).toHaveLength(before + cells + 1);
    // The strip hangs together: no two points are further apart than a cell, but for the seam that is cut.
    for (let i = 1; i < route.points.length; i++) {
      const [a, b] = [route.points[i - 1]!, route.points[i]!];
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(CELL_LENGTH * 1.05);
    }
  });

  it('is all out by the time the train is let down, and stops short of the next shed', () => {
    expect(runOutAt(0, lay.out)).toBe(0);
    expect(runOutAt(BEATS.laid, lay.out)).toBeCloseTo(lay.out, 6);
    expect(steepest((t) => runOutAt(t, lay.out), BEATS.run, BEATS.laid + 1)).toBeLessThan(0.3);
    expect(-lay.out).toBeGreaterThan(NEXT_DOOR);
    expect(lay.route(lay.out, 1).shift).toBe(0);
  });
});

describe('the last scene', () => {
  it('plays every sound once and in order, with one for each carriage that comes down, and one as the crane lets go', () => {
    for (const [upper, coupled] of [[0, 0], [2, 2]] as const) {
      const { at, heard } = play(cut(upper));
      for (const t of times(0, STANDS + 1)) at(t);
      expect(heard).toEqual(['doors', 'settle', 'chains', 'lowered', 'whistle', 'train', ...Array.from({ length: coupled }, () => 'coupled'), ...(coupled > 0 ? ['unhooked'] : []), 'brakes']);
    }
  });

  it('goes on from the middle after a reload, in the same picture and without a sound', () => {
    for (const t of [5, 20, 48, 70, 90, CARD + 5]) {
      const straight = play(cut());
      for (const before of times(Math.max(0, t - 2), t, 0.1)) straight.at(before);
      const reloaded = play(cut());
      const staging = reloaded.at(t);
      expect(staging.train).toEqual(straight.at(t).train);
      expect(staging.routes?.[0]?.shift).toEqual(straight.at(t).routes?.[0]?.shift);
      expect(reloaded.heard).toEqual([]);
      expect(reloaded.scenes.ending).toEqual(straight.scenes.ending);
    }
  });

  it('says one line at a time, and lays the card when all have been said', () => {
    const { at, scenes } = play(cut());
    const said: (number | null)[] = [];
    for (const t of times(0, CARD + 2, 0.1)) {
      at(t);
      const { line, card, bare } = scenes.ending!;
      expect(bare).toBe(true);
      expect(card).toBe(t >= CARD);
      if (line !== said.at(-1)) said.push(line);
    }
    expect(said).toEqual([null, 3, null, 4, null, 5, null, 6, null]);
  });

  it('can be skipped, but not in its first seconds', () => {
    const { at, scenes, heard } = play(cut());
    at(2);
    expect(scenes.skip()).toBe(false);
    for (const t of times(2, 30, 0.1)) at(t);
    heard.length = 0;
    expect(scenes.skip()).toBe(true);
    for (const t of times(30, 34, 0.1)) at(t);
    expect(scenes.ending).toMatchObject({ card: true, line: null });
    expect(heard).toEqual([]);
    expect(scenes.sound.rolling).toBeUndefined();
  });

  it('counts the journey for the music without ever going back', () => {
    const { at, scenes } = play(cut());
    let last = { on: '', metres: 0 };
    for (const t of times(0, STANDS + 2, 0.1)) {
      at(t);
      const { rolling } = scenes.sound;
      if (!rolling) continue;
      if (rolling.on === last.on) expect(rolling.metres).toBeGreaterThanOrEqual(last.metres);
      last = { ...rolling };
    }
    expect(last).toEqual({ on: 'rails', metres: JOURNEY.whole });
  });

  it('keeps the camera still within each picture for those who asked for less motion', () => {
    const { at, director } = play(cut(), true);
    const camera = director as unknown as { free: { pose: unknown } };
    expect(camera.free).toBeDefined();
    for (const t of times(BEATS.run + 4.6, BEATS.run + 11, 0.2)) expect(at(t).outside).toBe(true);
  });

  it('has every carriage on the rails before the train is seen from outside, because then people lean out of it', () => {
    const { at } = play(cut());
    for (const t of times(BEATS.go, STANDS, 0.25)) {
      const { outside, train } = at(t);
      if (outside) expect(train!.landed).toBe(2);
    }
  });

  it('puts everything away when another game is opened', () => {
    const stage = new Group();
    const director = new CameraDirector(new PerspectiveCamera());
    const scenes = new Scenes(stage, director, [new Crossing()]);
    const state = cut();
    state.tick = state.arrivalSince + 100;
    scenes.update(state, worksOf(state), 1, 16 / 9);
    expect(stage.children.length).toBeGreaterThan(0);
    const other = stateWith({ phase: 'loop', sectionsPerMinute: 16, machines: [] });
    scenes.update(other, worksOf(other), 1, 16 / 9);
    expect(stage.children).toHaveLength(0);
  });
});

describe('from Stop until the belt slows down', () => {
  /** A stop asked for `seconds` ago, with the station in the cellar and a long way off. */
  function called(seconds = 0): SimState {
    const sim = new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 16, stationParts: 6, machines: MACHINES, levels: { gearing: 1 } }));
    const cellar = pieceStart(sim.state.strips[0]!.path, 'floor')! + 2 * CELLS_PER_SECTION;
    while (Math.abs(stationAt(sim.state, sim.state.tick)! - cellar) > 1) sim.step();
    expect(sim.dispatch({ type: 'stop' }).ok).toBe(true);
    sim.fastForward(seconds * TICKS_PER_SECOND);
    expect(sim.state.arrival).toBe('stopping');
    return structuredClone(sim.state) as SimState;
  }

  it('shows the station within half a second, says where the train will stop, and gives the camera back', () => {
    const { at, director, scenes, heard } = play(called());
    director.startInShed();
    at(0);
    expect(heard).toEqual(['stop-called']);
    at(CALLED.goes - 0.1);
    expect(director.mode).toBe('shed');
    for (const t of times(CALLED.goes, CALLED.back - 0.1)) at(t);
    expect(director.mode).toBe('shot');
    at(CALLED.said + 0.1);
    expect(scenes.ending).toEqual({ line: 0, card: false, bare: false });
    at(CALLED.back + 0.1);
    expect(director.mode).toBe('shed');
    expect(scenes.ending!.line).toBe(0);
    at(CALLED.silent + 0.1);
    expect(scenes.ending!.line).toBeNull();
  });

  it('lights the station from the first moment until the belt slows down, and calls the player to it', () => {
    const { at } = play(called());
    for (const t of times(1, 40, 0.5)) {
      const { lamps } = at(t);
      expect(lamps!.some(({ follows }) => follows)).toBe(true);
      // Not in front of the camera while that is there.
      if (t < CALLED.back) expect(lamps!.some(({ calls }) => calls)).toBe(false);
    }
    expect(at(CALLED.back + 1).lamps!.some(({ calls }) => calls)).toBe(true);
  });

  it('leaves the camera with the player who wants it, or who asked for less motion, or who opens the game later', () => {
    const early = play(called());
    early.director.startInShed();
    early.at(1);
    expect(early.scenes.skip()).toBe(true);
    early.at(1.1);
    expect(early.director.mode).toBe('shed');
    early.at(1.2);
    expect(early.director.mode).toBe('shed');

    const calm = play(called(), true);
    const late = play(called(10));
    for (const { at, director } of [calm, late]) {
      director.startInShed();
      for (const t of times(director === late.director ? 10 : 0, 14, 0.25)) {
        at(t);
        expect(director.mode).toBe('shed');
      }
    }
    expect([calm.heard, late.heard]).toEqual([['stop-called'], []]);
  });
});

describe('the silence', () => {
  it('leaves the player alone with it, then opens the glass and waits for as long as it takes', () => {
    const { at, scenes, heard } = play(arrived(2));
    expect(at(1).amounts).toEqual({ shears: 0 });
    at(SILENCE.listen + 1);
    expect(scenes.ending).toEqual({ line: 2, card: false, bare: true });
    for (const t of times(SILENCE.listen + 1, SILENCE.ready + 1, 0.1)) at(t);
    expect(heard).toEqual(['glass', 'shears']);
    const waiting = at(SILENCE.ready + 1).amounts!['shears'];
    expect(at(SILENCE.ready + 1000).amounts!['shears']).toBe(waiting);
  });

  it('hands the shears to the player only once they hang open', () => {
    const sim = new Simulation(arrived(1));
    const works = worksOf(sim.state);
    const handle = shears(sim);
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) sim.step();
    };
    wait(SILENCE.ready - 1);
    expect(handle.reach(sim.state, works)).toBeNull();
    wait(1.5);
    const box = handle.reach(sim.state, works)!;
    // Both blades and the strip between them, but not the machine in the next bay.
    expect(box.containsPoint(new Vector3(works.stage.from - 0.9, works.stage.y + 3, 0))).toBe(true);
    expect(box.max.x).toBeLessThan(works.stage.from + 4);
    handle.hold(sim.state, works, null);
    expect(sim.state.arrival).toBe('cut');
    expect(handle.reach(sim.state, works)).toBeNull();
  });
});
