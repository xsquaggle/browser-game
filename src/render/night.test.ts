import { Euler, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LINE } from '../models/parts/drive-measures.ts';
import { Simulation, stateWith } from '../sim/index.ts';
import type { ReadonlyState } from '../sim/index.ts';
import truck from '../techart/animations/train/carriage-truck.animation.ts';
import { Builder } from './builder.ts';
import { NIGHT, NightCarriage, hangAt, nightAt, nightBay } from './night.ts';
import { NO_STAGING } from './staging.ts';
import { worksOf } from './works.ts';

const works = (night: number, shakers: number[] = []) =>
  new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 20, night, machines: shakers.map((bay) => ({ kind: 'shaker', run: 'return', bay })) }));
const middle = (state: ReadonlyState, bay: number) => nightBay(state, bay)!.matrix.elements[12]!;
/** The pointer, from far in front of the works. */
const pointAt = (x: number, y = 5) => new Ray(new Vector3(x, y, 60), new Vector3(0, 0, -1));

/** A hand that takes the carriage at `grab` metres from its middle. */
function taken(sim: Simulation, grab = 0): Builder {
  const builder = new Builder(sim);
  const { state } = sim;
  builder.point(state, pointAt(middle(state, state.night!) + grab));
  expect(builder.status.hovered).toBe('night');
  builder.pickUp(state, 'night');
  return builder;
}

describe('where the night carriage hangs', () => {
  it('has its middle in any bay but the first and the last', () => {
    const { state } = works(5);
    expect(Array.from({ length: 10 }, (_, bay) => nightBay(state, bay) !== null)).toEqual([false, ...Array(8).fill(true), false]);
  });

  it('stays in front of the shaft and its hangers', () => {
    const { min, max } = nightAt(works(5).state)!;
    expect(min.z).toBeGreaterThan(LINE.z + LINE.slider.radius);
    expect(max.x - min.x).toBeCloseTo(NIGHT.length);
  });

  it('hangs wheels up, with its windows on the side of the land', () => {
    const at = hangAt(3, 10, undefined);
    const tread = new Vector3().applyMatrix4(at), roof = new Vector3(0, NIGHT.rail - NIGHT.roof, 0).applyMatrix4(at);
    expect(tread.toArray()).toEqual([expect.closeTo(3), expect.closeTo(10 + NIGHT.rail), expect.closeTo(NIGHT.z)]);
    expect(roof.y).toBeCloseTo(10 + NIGHT.roof);
    expect(new Vector3(0, 0, -1).transformDirection(at).z).toBeCloseTo(-1);
  });

  it('turns about its middle in a scene', () => {
    const place = { x: 0, y: 0, z: 0, hung: false };
    const centre = (turned: number) => new Vector3(0, (NIGHT.rail - NIGHT.roof) / 2, 0).applyMatrix4(hangAt(3, 10, { ...place, turned }));
    expect(centre(0).distanceTo(centre(1))).toBeCloseTo(0);
    expect(new Vector3(0, 1, 0).transformDirection(hangAt(3, 10, { ...place, turned: 0 })).y).toBeCloseTo(1);
  });

  it('keeps the camera out of it', () => {
    const { solids } = worksOf(works(3).state);
    expect(solids).toContainEqual(nightAt(works(3).state));
  });
});

describe('rolling the night carriage by hand', () => {
  it('follows the pointer from where it was taken, however high that is', () => {
    const sim = works(7);
    const builder = taken(sim, 4);
    builder.point(sim.state, pointAt(middle(sim.state, 7) + 4.5, 5));
    expect(builder.nightHeldAt?.bay).toBe(7);
    builder.point(sim.state, pointAt(middle(sim.state, 4) + 4, 30));
    expect(builder.status.spot).toMatchObject({ run: 'return', bay: 4, fits: true });
    builder.click(sim.state, false);
    expect(sim.state.night).toBe(4);
    expect(builder.status.tool).toBe('hand');
  });

  it('stops at a machine as at a buffer, says why, and stays there', () => {
    const sim = works(7, [2]);
    const builder = taken(sim);
    // Faster than there are frames.
    builder.point(sim.state, pointAt(middle(sim.state, 3)));
    expect(builder.status.spot).toMatchObject({ bay: 3, fits: false, reason: 'taken' });
    expect(builder.nightHeldAt?.bay).toBe(4);
    builder.click(sim.state, false);
    expect(sim.state.night).toBe(4);
  });

  it('is put back without a command', () => {
    const sim = works(7);
    const builder = taken(sim);
    expect(builder.status.spot).toMatchObject({ bay: 7, fits: true, reason: null });
    sim.takeEvents();
    expect(builder.click(sim.state, false)).toBeNull();
    builder.pickUp(sim.state, 'night');
    builder.point(sim.state, pointAt(middle(sim.state, 5)));
    builder.cancel();
    expect(builder.nightHeldAt).toBeNull();
    expect([sim.state.night, sim.takeEvents()]).toEqual([7, []]);
  });

  it('goes from place to place with the arrow keys, past what is in its way, and not to another run', () => {
    const sim = works(8, [4]);
    const builder = new Builder(sim);
    builder.pickUp(sim.state, 'night');
    const visited = [];
    for (let bay = builder.step(sim.state, -1, 0); bay; bay = builder.step(sim.state, -1, 0)) visited.push(bay.bay);
    expect(visited).toEqual([7, 6, 2, 1]);
    expect(builder.step(sim.state, 0, 1)).toBeNull();
  });

  it('marks every bay that it could cover', () => {
    const sim = works(8, [4]);
    const builder = new Builder(sim);
    builder.pickUp(sim.state, 'night');
    expect(builder.free(sim.state).map(({ bay }) => bay).sort()).toEqual([0, 1, 2, 3, 5, 6, 7, 8, 9]);
  });

  it('is chosen with a click, and cannot be removed', () => {
    const sim = works(5);
    const builder = new Builder(sim);
    builder.point(sim.state, pointAt(middle(sim.state, 5)));
    builder.click(sim.state, false);
    expect(builder.status.selected).toBe('night');
    expect(builder.remove()).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.state.night).toBe(5);
  });
});

describe('the night carriage on the move', () => {
  /** Where it is after each frame while it rolls from one bay to another. */
  function roll(from: number, to: number) {
    const sim = works(from);
    const night = new NightCarriage();
    night.sync(sim.state, null, 0, 0, 1 / 60, NO_STAGING);
    const start = night.place.x;
    sim.dispatch({ type: 'hang-night', bay: to });
    const frames = Array.from({ length: 120 }, () => {
      night.sync(sim.state, null, 0, 0, 1 / 60, NO_STAGING);
      return { x: night.place.x, at: night.matrix.clone() };
    });
    return { sim, night, start, frames };
  }

  it('rolls there and does not jump', () => {
    const { sim, start, frames } = roll(8, 1);
    const xs = [start, ...frames.map(({ x }) => x)];
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]!).toBeLessThanOrEqual(xs[i - 1]!);
      expect(xs[i - 1]! - xs[i]!).toBeLessThan(0.6);
    }
    expect(xs.at(-1)).toBeCloseTo(middle(sim.state, 1), 2);
  });

  it('turns its wheels on the underside of the rail without slipping', () => {
    const night = new NightCarriage();
    const sim = works(3);
    night.sync(sim.state, null, 0, 0, 1 / 60, NO_STAGING);
    const before = night.place.x;
    sim.dispatch({ type: 'hang-night', bay: 4 });
    night.sync(sim.state, null, 0, 0, 1 / 60, NO_STAGING);
    const metres = night.place.x - before;
    const wheel = { position: new Vector3(), rotation: new Euler(), scale: new Vector3(1, 1, 1) };
    for (const move of Object.values(truck)) move(wheel, night.input);
    // The top of a wheel touches the rail. It stands still there if it goes back round the axle as fast as the axle goes on.
    expect(metres).toBeGreaterThan(0.1);
    expect(wheel.rotation.z * 0.46).toBeCloseTo(metres);
  });

  it('is simply there in a game that was loaded', () => {
    const night = new NightCarriage();
    for (const bay of [8, 2]) {
      const { state } = works(bay);
      night.sync(state, null, 0, 0, 1 / 60, NO_STAGING);
      expect(night.place.x).toBe(middle(state, bay));
    }
  });
});
