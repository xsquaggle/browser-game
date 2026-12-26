import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { REGULATOR } from '../models/parts/train-parts.ts';
import { CELLS_PER_SECTION, Simulation, cellCount, mainStrip, stateWith } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { baysOf, findBay } from './bays.ts';
import { regulatorAt } from './fixtures.ts';
import { travelOf } from './motion.ts';
import { baySpot, crankSpot, landSpot } from './spots.ts';
import { stationTop } from './station.ts';
import { worksOf } from './works.ts';

const loop = () => stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
const BAY = { strip: 'near', run: 'floor', bay: 3 };

/** The works with a finished station that begins in a slot. */
function withStation(first: number): SimState {
  const state = loop();
  const { land } = mainStrip(state);
  land.station.fill(0);
  for (let i = 0; i < CELLS_PER_SECTION; i++) land.station[first + i] = 6;
  return state;
}

describe('spots on the land', () => {
  it('lie over the belt, and right way up over the stage', () => {
    const state = loop();
    const strip = mainStrip(state);
    const bay = baysOf(strip).find(({ run, bay }) => run === 'stage' && bay === 2)!;
    const at = landSpot(strip, bay.place + 0.5)!;
    const middle = new Vector3().setFromMatrixPosition(bay.matrix);
    expect(at.x).toBeCloseTo(middle.x);
    expect(at.y).toBeGreaterThan(middle.y + 0.5);
  });

  it('go on around a loop, and end with a strip that has ends', () => {
    const joined = mainStrip(loop());
    const cells = cellCount(joined);
    expect(landSpot(joined, cells + 5)!.distanceTo(landSpot(joined, 5)!)).toBeLessThan(1e-6);
    expect(landSpot(joined, -5)!.distanceTo(landSpot(joined, cells - 5)!)).toBeLessThan(1e-6);

    const open = mainStrip(stateWith({ phase: 'stage', sectionsPerMinute: 16, machines: [] }));
    expect(landSpot(open, -5)).toBeNull();
    expect(landSpot(open, cellCount(open) + 5)).toBeNull();
  });
});

describe('the spot of a bay', () => {
  it('is over its middle, and there is none for a bay that has not been opened', () => {
    const state = loop();
    const middle = new Vector3().setFromMatrixPosition(findBay(state, BAY)!.matrix);
    expect(baySpot(state, BAY)!.x).toBeCloseTo(middle.x);
    expect(baySpot(state, BAY)!.y).toBeGreaterThan(middle.y + 1);
    expect(baySpot(state, { ...BAY, bay: 99 })).toBeNull();
  });
});

describe('the spot of the station', () => {
  it('is null before its first part', () => {
    const state = loop();
    mainStrip(state).land.station.fill(0);
    expect(stationTop(mainStrip(state), 1)).toBeNull();
  });

  it('rides with the belt and stays over the middle of the platform', () => {
    const first = 100;
    const simulation = new Simulation(withStation(first));
    const seen: Vector3[] = [];
    for (let i = 0; i < 5; i++) {
      const strip = mainStrip(simulation.state);
      const top = stationTop(strip, 1)!;
      // The cell in the middle lies under it, on whichever run it is.
      const place = travelOf(strip, 1) - (first + CELLS_PER_SECTION / 2 - 1);
      const under = landSpot(strip, place)!;
      const along = landSpot(strip, place + 0.1)!.sub(under).normalize();
      expect(Math.abs(top.clone().sub(under).dot(along))).toBeLessThan(0.1);
      seen.push(top);
      for (let ticks = 0; ticks < 40; ticks++) simulation.step();
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]!.distanceTo(seen[i - 1]!)).toBeGreaterThan(1);
  });
});

describe('the spot of the crank', () => {
  it('goes round its axle with the belt, until the locomotive turns it into the regulator', () => {
    const state = stateWith({ phase: 'stage', sectionsPerMinute: 16, machines: [] });
    state.locomotive = false;
    const strip = mainStrip(state);
    const { x, y, z, size } = regulatorAt(worksOf(state), 0);
    const seen = new Set<string>();
    for (let quarter = 0; quarter < 8; quarter++) {
      strip.phase = (quarter % 2) / 2;
      strip.steps = Math.floor(quarter / 2);
      const spot = crankSpot(state, worksOf(state), 1)!;
      // It is seen from the seat and a little from the side, which hardly shortens the arm.
      expect(Math.abs(Math.hypot(spot.x - x, spot.y - y) - REGULATOR.arm * size)).toBeLessThan(0.06);
      expect(spot.z).toBeGreaterThan(z + 0.1);
      seen.add(`${spot.x > x} ${spot.y > y}`);
    }
    expect(seen.size).toBe(4);
    state.locomotive = true;
    expect(crankSpot(state, worksOf(state), 1)).toBeNull();
  });
});
