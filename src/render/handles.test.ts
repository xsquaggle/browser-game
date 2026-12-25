import { Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { REGULATOR } from '../models/parts/train-parts.ts';
import { Simulation, speedLimits, stateWith } from '../sim/index.ts';
import { regulatorAt } from './fixtures.ts';
import { crank, regulator } from './handles.ts';
import { worksOf } from './works.ts';

/** From the seat, straight at a point beside the lever's axle. */
function towards({ x, y }: { x: number; y: number }, right: number, up: number): Ray {
  return new Ray(new Vector3(x + right, y + up, 5), new Vector3(0, 0, -1));
}

describe('the crank', () => {
  it('keeps the belt going for as long as it is held, and for a moment longer', () => {
    const game = new Simulation();
    const works = worksOf(game.state);
    const handle = crank(game);
    const steps = () => game.state.strips[0]!.steps;
    const before = steps();
    for (let tick = 0; tick < 60; tick++) {
      handle.hold(game.state, works, null);
      game.step();
    }
    const held = steps();
    expect(held).toBeGreaterThan(before);
    for (let tick = 0; tick < 200; tick++) game.step();
    const stopped = steps();
    expect(stopped).toBeGreaterThanOrEqual(held);
    for (let tick = 0; tick < 100; tick++) game.step();
    expect(steps()).toBe(stopped);
  });

  it('is gone once the locomotive runs, and the regulator can be reached instead', () => {
    const fresh = new Simulation().state;
    const running = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const link = new Simulation();
    expect(crank(link).reach(fresh, worksOf(fresh))).not.toBeNull();
    expect(regulator(link, () => {}).reach(fresh, worksOf(fresh))).toBeNull();
    expect(crank(link).reach(running, worksOf(running))).toBeNull();
    expect(regulator(link, () => {}).reach(running, worksOf(running))).not.toBeNull();
  });
});

describe('the regulator', () => {
  const game = new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }));
  const works = worksOf(game.state);
  const axle = regulatorAt(works, 1);
  let clicks = 0;
  const handle = regulator(game, () => (clicks += 1));
  const pull = (right: number, up: number) => {
    handle.hold(game.state, works, towards(axle, right, up));
    return game.state.regulator;
  };

  it('says where the hand is on it', () => {
    const arm = REGULATOR.arm * axle.size;
    for (const lean of [-0.6, 0, 0.6]) {
      const right = arm * Math.sin(lean);
      pull(right, arm * Math.cos(lean));
      expect(handle.grip!(game.state, works).x - axle.x).toBeCloseTo(right, 1.5);
    }
  });

  it('goes from the slowest speed on the left to the fastest on the right, and never past them', () => {
    const { slowest, fastest } = speedLimits(game.state);
    expect(pull(-0.4, 0)).toBe(slowest);
    expect(pull(0.4, 0)).toBe(fastest);
    let last = 0;
    for (let angle = 170; angle >= 10; angle -= 5) {
      const speed = pull(0.4 * Math.cos((angle * Math.PI) / 180), 0.4 * Math.sin((angle * Math.PI) / 180));
      expect(speed).toBeGreaterThanOrEqual(last);
      last = speed;
    }
  });

  it('clicks once for each notch, and not while the hand rests', () => {
    pull(0.2, 0.3);
    clicks = 0;
    pull(0.2, 0.3);
    expect(clicks).toBe(0);
    pull(-0.4, 0);
    expect(clicks).toBe(1);
  });
});
