import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { Simulation, TICKS_PER_SECOND, stateWith } from '../../../sim/index.ts';
import type { Command, Layout, SimState } from '../../../sim/index.ts';
import { CameraDirector } from '../../camera/director.ts';
import { STACKED } from '../../passengers.ts';
import type { Staging } from '../../staging.ts';
import { worksOf } from '../../works.ts';
import { STOREY } from '../ending/plan.ts';
import { Scenes } from '../scenes.ts';
import { CarriageArrival, hangsAt } from './carriage.ts';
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
  const scenes = new Scenes(stage, director, [new UndercroftArrival(), new CarriageArrival()]);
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
    load: (state: SimState) => void (sim = new Simulation(state)),
  };
}

const scenes = [
  { name: 'a carriage', command: CARRIAGE, lasts: 5, first: 'crane' },
  { name: 'the Undercroft', command: UNDERCROFT, lasts: 9.2, first: 'peg-in' },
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
    expect(game.heard.filter((name) => name === 'peg-in').length).toBe(command === UNDERCROFT ? 20 : 0);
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
