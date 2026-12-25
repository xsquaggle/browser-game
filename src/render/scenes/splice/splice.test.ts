import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { CELL_LENGTH, Simulation, TICKS_PER_SECOND, cellCount, stateWith } from '../../../sim/index.ts';
import type { Layout, ReadonlyState, SimState } from '../../../sim/index.ts';
import { fallenAt, openAt } from '../../../techart/animations/draw-bar.animation.ts';
import { ENDS_MEET, SPLICE_SECONDS, WAITS } from '../../../techart/animations/splicer.animation.ts';
import { SPLICE_LASTS, STITCHES, stitchLands } from '../../../techart/effects/splice.ts';
import { CameraDirector } from '../../camera/director.ts';
import { pointsOf } from '../../route.ts';
import type { Staging } from '../../staging.ts';
import { SHED, worksOf } from '../../works.ts';
import { Scenes } from '../scenes.ts';
import { splicerLever } from './by-hand.ts';
import { LooseEnd } from './loose-end.ts';
import { ASIDE, BEATS, OPENS_FIRST, WAY, barAt, ranAt, splicerAt, wheelBehind } from './plan.ts';
import { Splice } from './splice.ts';

/** Each one once, and in this order. */
const SOUNDS = ['points', 'roll-down', 'rails-up', 'loose-end', 'trolley', 'ends-meet', 'splice'];

const STEP = 1 / 60;
const times = (from: number, to: number, step = STEP) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

const LAYOUT = { sectionsPerMinute: 30, machines: [{ kind: 'crimper', run: 'stage', bay: 0 }, { kind: 'flocker', run: 'stage', bay: 1 }] } as const;

/** A game with a tenth of the roll left. */
function before(phase: Layout['phase'] = 'undercroft'): SimState {
  const state = stateWith({ ...LAYOUT, phase });
  state.strips[0]!.roll = 330;
  return state;
}

/** The scene over a running game. `at` plays on until so many seconds after the lever. */
function play(start = before(), { calm = false, seated = false } = {}) {
  const sim = new Simulation(start);
  const camera = new PerspectiveCamera();
  const director = new CameraDirector(camera);
  director.calm = calm;
  if (seated) director.startInCarriage();
  const scenes = new Scenes(new Group(), director, [new Splice()]);
  const heard: string[] = [];
  const frame = (): Staging => {
    const staging = scenes.update(sim.state, worksOf(sim.state), 1, 16 / 9);
    director.update(staging.works ?? worksOf(sim.state), 16 / 9, 1 / TICKS_PER_SECOND);
    heard.push(...scenes.takeCues());
    return staging;
  };
  frame();
  const pull = (): Staging => {
    expect(sim.dispatch({ type: 'splice' }).ok).toBe(true);
    return frame();
  };
  const run = (seconds: number): Staging => {
    let staging = frame();
    for (let i = 0; i < Math.round(seconds * TICKS_PER_SECOND); i++) {
      sim.step();
      staging = frame();
    }
    return staging;
  };
  return { sim, camera, director, scenes, heard, pull, run };
}

describe('the loose end of the strip', () => {
  const sim = new Simulation(before());
  sim.dispatch({ type: 'splice' });
  const main = sim.state.strips[0]!;
  const floor = worksOf(sim.state).stage.y + SHED.cellar;
  const end = new LooseEnd(main.path, floor);
  const cells = cellCount(main);

  it('runs until it lies where the strip begins, and the strip lies on the loop', () => {
    const { points } = end.route(WAY, 0);
    expect(points).toHaveLength(cells + 1);
    const [first, last] = [points[0]!, points[cells]!];
    expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeLessThan(0.02);
    const loop = pointsOf(main.path);
    for (const [i, { x, y }] of points.entries()) {
      const at = loop[(i - ASIDE / CELL_LENGTH + cells) % cells]!;
      expect(Math.hypot(x - at.x, y - at.y), `cell ${i}`).toBeLessThan(0.12);
    }
  });

  it('stops short for a breath, and then its two ends touch and are one, before the machine comes down', () => {
    const route = (t: number) => end.route(ranAt(t, end.from), wheelBehind(t), t >= BEATS.meets);
    const gap = ({ points }: ReturnType<typeof route>) => points[0]!.x - points[cells]!.x;
    expect(gap(route(BEATS.short))).toBeGreaterThan(0.5);
    expect(gap(route(BEATS.closes))).toBeCloseTo(gap(route(BEATS.short)), 5);
    expect(route(BEATS.meets - STEP).closed).toBe(false);
    expect(route(BEATS.meets)).toMatchObject({ closed: true, shift: 0 });
    expect(gap(route(BEATS.meets))).toBeCloseTo(0, 5);
    expect(BEATS.blow - BEATS.meets).toBeGreaterThan(1);
  });

  it('never tears the strip apart, and never stretches it', () => {
    for (const t of times(BEATS.end - 0.5, BEATS.meets + 0.2, 0.05)) {
      const { points } = end.route(ranAt(t, end.from), wheelBehind(t));
      for (let i = 1; i <= cells; i++) {
        const [a, b] = [points[i - 1]!, points[i]!];
        const gap = Math.hypot(a.x - b.x, a.y - b.y);
        // What lies in the Pit is folded up, and nobody sees it.
        if (Math.min(a.y, b.y) > floor + 1.5) expect(gap, `cell ${i} at ${t.toFixed(2)} s`).toBeLessThan(CELL_LENGTH * 1.06);
      }
    }
  });

  it('gets there with the splicer, not before the wheel that carries it', () => {
    expect(wheelBehind(BEATS.meets)).toBeCloseTo(0, 5);
    expect(ranAt(BEATS.meets, end.from)).toBeCloseTo(WAY, 5);
    const steps = times(BEATS.end, BEATS.meets).map((t) => ranAt(t + STEP, end.from) - ranAt(t, end.from));
    expect(Math.min(...steps)).toBeGreaterThan(-1e-9);
    // Less than 30 m in a second, or nobody could follow it.
    expect(Math.max(...steps) / STEP).toBeLessThan(30);
  });
});

describe('the splicer', () => {
  it('leaves a moment in which both ends can be seen, and then its needle comes down on the beat', () => {
    const clock = (t: number) => ((splicerAt(t) - WAITS) / (1 - WAITS)) * SPLICE_SECONDS;
    expect(clock(BEATS.meets + 0.5)).toBeCloseTo(2.7, 5);
    expect(clock(BEATS.blow)).toBeCloseTo(ENDS_MEET, 5);
    const steps = times(0, BEATS.over).map((t) => splicerAt(t + STEP) - splicerAt(t));
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1e-9);
  });
});

describe('the bar at the loose end', () => {
  it('holds on until the last stitch is in, and is out of the way before the cut', () => {
    const last = BEATS.blow + stitchLands(STITCHES - 1);
    expect(barAt(last)).toBe(0);
    expect(BEATS.free - last).toBeLessThan(0.4);
    expect(openAt(barAt(BEATS.free + 0.3))).toBeGreaterThan(Math.PI / 2);
    // It lies lower than its levers are long, so nothing of it is left over the strip.
    expect(fallenAt(barAt(BEATS.loop))).toBeGreaterThan(3.3);
    expect(BEATS.loop - BEATS.blow).toBeGreaterThan(SPLICE_LASTS);
  });
});

describe('the splice', () => {
  it('begins with the lever, holds the works while they are sewn, and gives them back', () => {
    const { sim, scenes, pull, run, heard } = play();
    const staging = pull();
    expect(staging.state).toBeDefined();
    expect(staging.splice).toEqual({ met: null, applause: false });
    expect(scenes.bare).toBe(true);
    expect(scenes.sound).toEqual({ still: true });
    const held = run(BEATS.blow + 0.2);
    expect(held.state!.strips[0]!.steps).toBe(sim.state.splicedAt);
    expect(sim.state.strips[0]!.steps).toBeGreaterThan(sim.state.splicedAt);
    expect(held.splice!.met).not.toBeNull();
    expect(heard).toEqual(SOUNDS);
    const after = run(BEATS.loop - BEATS.blow);
    expect(after.state).toBeUndefined();
    expect(after.routes).toBeUndefined();
    expect(scenes.sound).toEqual({ still: false });
    expect(run(BEATS.over)).toEqual({});
    expect(scenes.bare).toBe(false);
  });

  it('hands the camera back to where the player was', () => {
    for (const [seated, mode] of [[true, 'carriage'], [false, 'shed']] as const) {
      const { director, pull, run } = play(before(), { seated });
      pull();
      expect(director.mode).toBe('shot');
      run(BEATS.over + 4);
      expect(director.mode).toBe(mode);
    }
  });

  it('lets go of the camera for a player who takes it, and goes on around them', () => {
    const { director, pull, run } = play();
    pull();
    run(3);
    director.takeControl();
    expect(director.mode).toBe('shed');
    expect(run(1).routes).toBeDefined();
    run(BEATS.over);
    expect(director.mode).toBe('shed');
  });

  it('can be skipped, but not by the hand that pulled the lever', () => {
    const { scenes, pull, run } = play();
    pull();
    expect(scenes.skip()).toBe(false);
    run(1.5);
    expect(scenes.skip()).toBe(true);
    expect(run(0)).toEqual({});
  });

  it('opens the Undercroft first for a player who never did', () => {
    const { pull, run, heard } = play(before('stage'));
    expect(pull().amounts!['undercroft-wall']).toBe(0);
    expect(run(OPENS_FIRST).amounts!['undercroft-wall']).toBe(1);
    run(BEATS.blow - 0.5);
    expect(heard).toEqual(SOUNDS.slice(0, -1));
    run(1);
    expect(heard).toEqual(SOUNDS);
  });

  it('shows nothing of itself in a game that is opened or left alone in the middle of it', () => {
    const { sim, scenes, pull } = play();
    pull();
    const director = new CameraDirector(new PerspectiveCamera());
    const opened = new Scenes(new Group(), director, [new Splice()]);
    expect(opened.update(sim.state, worksOf(sim.state), 1, 16 / 9)).toEqual({});
    // A hidden tab catches up in one step.
    sim.fastForward((BEATS.over + 1) * TICKS_PER_SECOND);
    expect(scenes.update(sim.state, worksOf(sim.state), 1, 16 / 9)).toEqual({});
  });

  it('is the same for less motion, in pictures that stand still', () => {
    const { camera, pull, run } = play(before(), { calm: true });
    pull();
    const seen = new Set<string>();
    for (let t = 0; t < BEATS.carriage; t += 0.1) {
      run(0.1);
      seen.add(camera.position.toArray().map((x) => x.toFixed(3)).join(' '));
    }
    // The lever, the Pit, the return run, the last wheel, the seam, the whole loop, and at the very end the carriage.
    expect(seen.size).toBeLessThanOrEqual(7);
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('gives the lever to the player while the splicer waits', () => {
    const lever = (state: ReadonlyState) => splicerLever(new Simulation(before())).reach(state, worksOf(state));
    const early = before();
    early.strips[0]!.roll = 2000;
    expect(lever(early)).toBeNull();
    expect(lever(before('stage'))).toBeNull();

    const sim = new Simulation(before());
    const box = lever(sim.state)!;
    // In front of the trolley, left of where the strip begins.
    expect(box.max.x).toBeLessThan(sim.state.strips[0]!.path.x - 8);
    expect(box.min.z).toBeGreaterThan(5);
    splicerLever(sim).hold(sim.state, worksOf(sim.state), null);
    expect(sim.state.strips[0]!.joined).toBe(true);
    expect(lever(sim.state)).toBeNull();
  });
});
