import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { NIGHT_RAIL } from '../../../models/parts/shed-measures.ts';
import { CELLS_PER_SECTION, CELL_LENGTH, MOUNTAINS, Simulation, TICKS_PER_SECOND, bayPlace, cellCount, nextUnlock, pieceStart, stateWith } from '../../../sim/index.ts';
import type { Command, Layout, ReadonlyState, SimState } from '../../../sim/index.ts';
import { CameraDirector } from '../../camera/director.ts';
import { createPose } from '../../camera/pose.ts';
import { STACKED } from '../../passengers.ts';
import { frameAt } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { worksOf } from '../../works.ts';
import { STOREY } from '../ending/plan.ts';
import { CALLED } from '../ending/stopping.ts';
import { Scenes } from '../scenes.ts';
import { CarriageArrival, hangsAt } from './carriage.ts';
import { MountainsArrival, hangAt } from './mountains.ts';
import { BEATS, NightArrival, awayAt, turnedAt } from './night.ts';
import type { View } from './station.ts';
import { STAYS, StationArrival, UNFOLDS, lookAt, stationAt, viewOf } from './station.ts';
import { UndercroftArrival, litAt } from './undercroft.ts';

const LAYOUT = { sectionsPerMinute: 16, machines: [{ kind: 'crimper', run: 'stage', bay: 0 }] } as const;
const CARRIAGE: Command = { type: 'upgrade', id: 'carriage' };
const UNDERCROFT: Command = { type: 'unlock', id: 'undercroft' };

function rich(phase: Layout['phase'] = 'stage', carriage = 0): SimState {
  const state = stateWith({ ...LAYOUT, phase, levels: { gearing: 1, boiler: 2, carriage } });
  state.money = 1e6;
  return state;
}

/** The scenes over a running game. */
function play(start = rich(), { calm = false, seated = false } = {}) {
  let sim = new Simulation(start);
  const director = new CameraDirector(new PerspectiveCamera());
  director.calm = calm;
  if (seated) director.startInCarriage();
  const stage = new Group();
  const scenes = new Scenes(stage, director, [new UndercroftArrival(), new CarriageArrival(), new MountainsArrival(), new NightArrival(), new StationArrival()]);
  const heard: string[] = [];
  const frame = (): Staging => {
    const works = worksOf(sim.state);
    const staging = scenes.update(sim.state, works, 1, 16 / 9);
    director.update(works, 16 / 9, 1 / TICKS_PER_SECOND);
    heard.push(...scenes.takeCues());
    return staging;
  };
  frame();
  return {
    director, scenes, heard, stage, frame,
    /** As if the night carriage had just been bought. */
    hang(bay: number): Staging {
      (sim.state as SimState).night = bay;
      return frame();
    },
    buy(command: Command): Staging {
      expect(sim.dispatch(command)).toMatchObject({ ok: true });
      return frame();
    },
    run(seconds: number): Staging {
      let staging = frame();
      for (let i = 0; i < Math.round(seconds * TICKS_PER_SECOND); i++) {
        sim.step();
        staging = frame();
      }
      return staging;
    },
    /** As in a tab that was hidden. */
    sleep: (seconds: number) => sim.fastForward(seconds * TICKS_PER_SECOND),
    state: () => sim.state,
    load: (state: SimState) => void (sim = new Simulation(state)),
  };
}

const scenes = [
  { name: 'a carriage', command: CARRIAGE, lasts: 5, first: 'carriage-down' },
  { name: 'the Undercroft', command: UNDERCROFT, lasts: 9.2, first: 'bay-light' },
];

describe.each(scenes)('when $name arrives', ({ command, lasts, first }) => {
  it('the camera goes there without anything on the picture, and comes back to where the player was', () => {
    for (const seated of [false, true]) {
      const game = play(rich(), { seated });
      const was = game.director.mode;
      game.buy(command);
      game.run(1);
      expect(game.director.mode).toBe('shot');
      expect(game.scenes.bare).toBe(true);
      game.run(lasts);
      expect(game.director.mode).toBe(was);
      expect(game.scenes.bare).toBe(false);
      expect(game.stage.children).toHaveLength(0);
    }
  });

  it('it can be left at any time', () => {
    const game = play();
    game.buy(command);
    game.run(0.2);
    expect(game.scenes.skip()).toBe(true);
    expect(game.run(0.1)).toEqual({});
    expect(game.director.mode).toBe('shed');
    expect(game.scenes.skip()).toBe(false);
  });

  it('a player who takes the camera keeps it, and still gets to see the rest', () => {
    const game = play();
    game.buy(command);
    game.run(0.5);
    game.director.takeControl();
    expect(game.run(0.5)).not.toEqual({});
    expect(game.director.mode).toBe('shed');
    expect(game.scenes.bare).toBe(false);
    game.run(lasts + 2);
    expect(game.director.mode).toBe('shed');
  });

  it('those who asked for less motion keep their view, and it arrives there as well', () => {
    const game = play(rich(), { calm: true });
    game.buy(command);
    expect(game.run(1)).not.toEqual({});
    expect(game.director.mode).toBe('shed');
    expect(game.scenes.bare).toBe(false);
  });

  it('nothing happens again after a load, and a hidden tab finds it in place', () => {
    const game = play();
    game.buy(command);
    game.run(0.4);
    game.sleep(60);
    game.heard.length = 0;
    expect(game.run(0.2)).toEqual({});
    expect(game.director.mode).toBe('shed');
    const bought = rich();
    const sim = new Simulation(bought);
    sim.dispatch(command);
    game.load(sim.state as SimState);
    expect(game.run(0.2)).toEqual({});
    expect(game.heard).toEqual([]);
  });

  it('it is heard once', () => {
    const game = play();
    game.buy(command);
    game.run(lasts + 3);
    expect(game.heard[0]).toBe(first);
    expect(game.heard.filter((name) => name === 'coupled').length).toBe(command === CARRIAGE ? 1 : 0);
    expect(game.heard.filter((name) => name === 'bay-light').length).toBe(command === UNDERCROFT ? 20 : 0);
  });
});

describe('a new carriage', () => {
  it('hangs above everything that is there, comes down without a jump, and stands', () => {
    for (const storeys of [2, 3]) {
      expect(hangsAt(0, storeys)).toBeGreaterThan(STOREY);
      let last = hangsAt(0, storeys);
      for (let t = 0; t < 6; t += 1 / 60) {
        const up = hangsAt(t, storeys);
        expect(Math.abs(up - last)).toBeLessThan(0.2);
        expect(up).toBeGreaterThan(-0.1);
        last = up;
      }
      expect(last).toBeCloseTo(0, 2);
    }
    expect(STACKED).toHaveLength(3);
  });

  it('is told to the rest of the picture for as long as it hangs, also for the third', () => {
    const game = play(rich('undercroft', 1));
    expect(game.buy(CARRIAGE).newest?.landed).toBe(false);
    expect(game.run(3.2).newest?.landed).toBe(true);
    expect(game.run(3).newest).toBeUndefined();
  });
});

describe('the Undercroft', () => {
  it('lights one bay after another, and none is left burning', () => {
    expect(litAt(0, 4.5)).toBe(0);
    expect(litAt(0, 5)).toBe(1);
    expect(litAt(19, 5)).toBe(0);
    expect(litAt(19, 7)).toBe(1);
    expect(litAt(0, 10.3)).toBe(0);
    const game = play();
    game.buy(UNDERCROFT);
    expect(game.run(5.6).lamps?.length).toBeGreaterThan(5);
    expect(game.run(2).lamps).toHaveLength(20);
    expect(game.run(1.5).lamps).toHaveLength(20);
    expect(game.run(2).lamps ?? []).toHaveLength(0);
  });
});

describe('the mountains', () => {
  /** A game in which they are the next thing to be bought. */
  function before(): SimState {
    const sim = new Simulation(rich());
    const state = sim.state as SimState;
    while (nextUnlock(state)!.id !== 'mountain-strip') {
      state.money = 1e6;
      expect(sim.dispatch({ type: 'unlock', id: nextUnlock(state)!.id })).toMatchObject({ ok: true });
    }
    state.money = 1e6;
    return state;
  }
  const MOUNTAIN: Command = { type: 'unlock', id: 'mountain-strip' };

  it('come down from above the picture, and stand', () => {
    expect(hangAt(0)).toBe(44);
    let last = hangAt(0);
    for (let t = 0; t < 7; t += 1 / 60) {
      const up = hangAt(t);
      expect(Math.abs(last - up)).toBeLessThan(0.5);
      last = up;
    }
    expect(last).toBeCloseTo(0, 3);
  });

  it('hang with their land and all that carries it, and then they are on their own path', () => {
    const game = play(before());
    const { mountains, routes } = game.buy(MOUNTAIN);
    expect(mountains?.landed).toBe(false);
    const [own, far] = routes!;
    expect(own).toBeNull();
    const strip = game.state().strips.find(({ id }) => id === MOUNTAINS)!;
    expect(far!.points).toHaveLength(cellCount(strip) + 1);
    expect(far!.closed).toBe(true);
    expect(game.run(4.5).mountains?.landed).toBe(true);
    expect(game.run(4)).toEqual({});
    expect(game.heard).toEqual(['mountains-down', 'mountains-stand']);
  });

  it('are watched from the seat by whoever sits in the carriage', () => {
    const game = play(before(), { seated: true });
    game.buy(MOUNTAIN);
    expect(game.run(1).mountains).toBeDefined();
    expect(game.director.mode).toBe('carriage');
    expect(game.scenes.bare).toBe(false);
    game.run(7);
    expect(game.director.mode).toBe('carriage');
  });
});

describe('the night carriage', () => {
  /** Half its length and half its height, with the middle at 0, and the cellar floor under its place on the rail. */
  const [LONG, HIGH] = [5.4, 2.17];
  /** Half its width, and the front of the girder that carries the rail. */
  const [WIDE, GIRDER] = [1.3, 7.5];
  const FLOOR = -26 + 20.505;
  const from = (t: number) => awayAt(t, 34.5);
  const every = (step: number) => Array.from({ length: Math.round(7 / step) + 1 }, (_, i) => i * step);

  it('is let down standing, hangs still for a moment, and is turned over once', () => {
    expect(turnedAt(0)).toBe(0);
    expect(turnedAt(BEATS.turns)).toBe(0);
    expect(BEATS.turns - BEATS.down).toBeGreaterThan(0.4);
    expect(from(BEATS.down).y).toBeCloseTo(from(BEATS.turns).y, 3);
    expect(turnedAt((BEATS.turns + BEATS.turned) / 2)).toBeCloseTo(0.5, 1);
    expect(turnedAt(6)).toBeCloseTo(1, 3);
    for (const t of every(0.05)) expect(turnedAt(t)).toBeLessThan(1.03);
  });

  it('never touches the floor, and is turned in front of everything that hangs there', () => {
    for (const t of every(0.02)) {
      const angle = Math.PI * turnedAt(t);
      const reach = LONG * Math.abs(Math.sin(angle)) + HIGH * Math.abs(Math.cos(angle));
      const { y, z } = from(t);
      expect(y - reach, `floor at ${t}`).toBeGreaterThan(FLOOR);
      if (turnedAt(t) < 0.97) expect(z, `in front at ${t}`).toBeGreaterThan(4);
      // It goes in under the rail, lower than the stops at its ends, and only then up to it.
      if (t < BEATS.under && z < GIRDER - NIGHT_RAIL.z + WIDE) expect(y, `under the rail at ${t}`).toBeLessThan(-0.5);
    }
    expect(from(BEATS.meets)).toEqual({ y: 0, z: 0 });
  });

  it('is told to the rest of the picture until the crane has gone, and only when it is new', () => {
    const game = play(rich('loop'));
    expect(game.hang(7).night).toMatchObject({ x: 0, turned: 0, hung: false });
    expect(game.director.mode).toBe('shot');
    expect(game.run(5.3).night).toMatchObject({ y: 0, z: 0, hung: true });
    expect(game.run(3).night).toBeUndefined();
    expect(game.director.mode).toBe('shed');
    expect(game.hang(4).night).toBeUndefined();
    expect(game.heard).toEqual(['crane', 'gear-in', 'coupled', 'gear-out']);
  });

  it('hangs at once if the player rolls it away', () => {
    const game = play(rich('loop'));
    game.hang(7);
    expect(game.run(2).night).toBeDefined();
    expect(game.hang(4).night).toBeUndefined();
    expect(game.run(1).night).toBeUndefined();
    expect(game.director.mode).toBe('shed');
  });
});

describe('the station', () => {
  const PART: Command = { type: 'build-station-part' };
  const MACHINES = [
    ...[0, 1, 2].map((bay) => ({ kind: 'flocker', run: 'stage', bay })),
    ...[1, 4, 8].map((bay) => ({ kind: 'flocker', run: 'floor', bay })),
    { kind: 'flocker', run: 'ceiling', bay: 5 },
  ];
  /** The side of the train that is nearest to the land. */
  const TRAIN_SIDE = 3.85;
  /** With so many parts of it already there. */
  function begun(stationParts: number, sectionsPerMinute = 30): SimState {
    const state = stateWith({ phase: 'loop', sectionsPerMinute, stationParts, machines: MACHINES, levels: { gearing: 3, boiler: 3 } });
    state.money = 1e6;
    return state;
  }

  it('gets its next part when the camera is there, with a light that goes along', () => {
    const game = play(begun(3));
    expect(game.buy(PART).stationIn).toBe(UNFOLDS);
    const [lamp] = game.run(2).lamps!;
    expect(lamp).toMatchObject({ power: 1, follows: true });
    const [later] = game.run(1).lamps!;
    expect(Math.hypot(later!.pool!.x - lamp!.pool!.x, later!.pool!.y - lamp!.pool!.y)).toBeGreaterThan(1.5);
    // Once the camera is back, the cone shows where in the works that was.
    expect(game.director.mode).toBe('shot');
    expect(game.run(2).lamps!.some(({ calls }) => calls)).toBe(true);
    expect(game.director.mode).toBe('shed');
    expect(game.run(6)).toEqual({});
    expect(game.heard).toEqual(['station-part']);
  });

  it('keeps its light behind the spokes of the Great Wheel until it has come out', () => {
    const sim = new Simulation(begun(3));
    const { path } = sim.state.strips[0]!;
    const place = ({ state }: { state: ReadonlyState }) => stationAt(state, state.tick)!;
    while (Math.abs(place(sim) - pieceStart(path, 'inner-wheel')!) > 1) sim.step();
    expect(viewOf(sim.state, sim.state.tick)).toBeNull();
    const game = play(structuredClone(sim.state) as SimState);
    game.buy(PART);
    let seconds = 0;
    while (place({ state: game.state() }) < pieceStart(path, 'ceiling')! + 11 / CELL_LENGTH) {
      expect(game.run(0.5).lamps!.length).toBeGreaterThan(0);
      expect(game.director.mode).toBe('shed');
      seconds += 0.5;
    }
    expect(seconds).toBeGreaterThan(5);
    expect(game.run(1).lamps!.length).toBe(2);
    expect(game.run(3)).toEqual({});
  });

  it('moves evenly also between two ticks and from one lap to the next', () => {
    const sim = new Simulation(begun(1));
    const cells = cellCount(sim.state.strips[0]!);
    let last = stationAt(sim.state, sim.state.tick - 1)!;
    for (let i = 0; i < 60 * TICKS_PER_SECOND; i++) {
      sim.step();
      for (const alpha of [0.5, 1]) {
        const at = stationAt(sim.state, sim.state.tick - 1 + alpha)!;
        const step = (at - last + cells) % cells;
        expect(step).toBeGreaterThan(0);
        expect(step).toBeLessThan(0.2);
        last = at;
      }
    }
  });

  /** Says what is wrong with a view of the station at a place, `t` seconds into the shot, or null. */
  function faultFinder(state: ReadonlyState): (place: number, view: View, t: number) => string | null {
    const point = new Vector3(), pose = createPose();
    const { path } = state.strips[0]!;
    const { stage } = worksOf(state);
    const bays = MACHINES.map(({ run, bay }) => frameAt(path, bayPlace(path, run, bay)!, new Matrix4()).invert());
    return (place, view, t) => {
      lookAt(state, place, view, t, pose);
      const where = `${view} at ${place.toFixed(0)}, ${t} s`;
      for (const bay of bays) {
        const { x, y, z } = point.copy(pose.eye).applyMatrix4(bay);
        if (Math.abs(x) < 1.9 && Math.abs(z) < 3 && y > -0.5 && y < 6) return `${where}, inside a machine`;
      }
      // Where the line of sight goes through the near side of the train.
      const { x, y } = point.lerpVectors(pose.eye, pose.target, (TRAIN_SIDE - pose.eye.z) / (pose.target.z - pose.eye.z));
      const hidden = pose.eye.z > TRAIN_SIDE && Math.abs(pose.target.y - stage.y) < 2 && x > stage.from + 17 && x < stage.from + 40 && y > stage.y - 1;
      if (hidden) return `${where}, behind the train`;
      const section = place / CELLS_PER_SECTION;
      return view === 'front' && section > 8 && section < 16 ? `${where}, behind the spokes of the Great Wheel` : null;
    };
  }
  /** When to look. From the front it may glide behind the locomotive as the camera is about to leave. */
  const shotOf = (view: View): [from: number, to: number] => (view === 'front' ? [1.25, 3.5] : [0, STAYS]);

  it('is never looked at through the train or from inside a machine, wherever it is bought', () => {
    for (const parts of [2, 5]) for (const speed of [10, 30, 45]) {
      const sim = new Simulation(begun(parts, speed));
      const faultOf = faultFinder(sim.state);
      const seen = new Set<View | null>();
      const faults: string[] = [];
      /** Everything on the way there, four times a second, for one lap. */
      const places: number[] = [], views: (View | null)[] = [];
      for (let i = 0; i < (4 * 60 * 58) / speed + 4 * STAYS; i++) {
        sim.fastForward(TICKS_PER_SECOND / 4);
        places.push(stationAt(sim.state, sim.state.tick)!);
        views.push(viewOf(sim.state, sim.state.tick));
      }
      for (let start = 0; start + 4 * STAYS < places.length; start++) {
        const view = views[start]!;
        seen.add(view);
        if (!view) continue;
        const [from, to] = shotOf(view);
        for (let t = from; t <= to; t += 0.25) {
          const fault = faultOf(places[start + t * 4]!, view, t);
          if (fault) faults.push(`${fault}, ${speed} a minute`);
        }
      }
      expect(faults).toEqual([]);
      expect([...seen].sort()).toEqual(parts === 2 ? expect.arrayContaining(['board', 'board-ahead', 'front', null]) : expect.arrayContaining(['ahead', 'along', 'close', 'front', null]));
    }
  });

  it('is seen as well after Stop, while the belt gathers speed', () => {
    for (const speed of [10, 45]) {
      const sim = new Simulation(begun(6, speed));
      const faultOf = faultFinder(sim.state);
      const faults: string[] = [];
      for (let section = 0; section < 58; section++) {
        sim.fastForward((60 / speed) * TICKS_PER_SECOND);
        const stopped = new Simulation(structuredClone(sim.state) as SimState);
        expect(stopped.dispatch({ type: 'stop' }).ok).toBe(true);
        stopped.fastForward(CALLED.goes * TICKS_PER_SECOND);
        const view = viewOf(stopped.state, stopped.state.tick);
        if (!view) continue;
        const [, to] = shotOf(view);
        for (let t = 0; t <= to; t += 0.25) {
          const fault = faultOf(stationAt(stopped.state, stopped.state.tick)!, view, t);
          if (fault && t >= shotOf(view)[0]) faults.push(`${fault}, ${speed} a minute`);
          stopped.fastForward(TICKS_PER_SECOND / 4);
        }
      }
      expect(faults).toEqual([]);
    }
  });
});
