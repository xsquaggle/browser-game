import { BoxGeometry, InstancedMesh, Matrix4, Object3D, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { CART, HOIST_ARM, HOIST_RAIL } from '../models/parts/hoist-measures.ts';
import { TICKS_PER_SECOND, mainStrip, stateWith } from '../sim/index.ts';
import type { SimEvent, SimState, ThingHoisted } from '../sim/index.ts';
import { findBay } from './bays.ts';
import { Hoists } from './hoists.ts';
import { netFloor } from './net-loads.ts';
import type { Net } from './net-loads.ts';

/** Nets that always have what a cart comes for, and count what is owed. */
class Nets {
  owed = 0;
  taken: Net[] = [];
  since = 0;
  keep = () => { this.owed++; };
  letGo = () => { this.owed--; };
  take = (net: Net, now: number) => {
    if (now < this.since) return null;
    this.owed--;
    this.taken.push(net);
    return { geometry: new BoxGeometry(), at: new Matrix4().makeTranslation(4 * net.bay, 1, 2), since: this.since };
  };
}

const spot = new Vector3(), matrix = new Matrix4();

describe('hoists', () => {
  let state: SimState, nets: Nets, parent: Object3D, hoists: Hoists, now: number;
  const planter = () => state.machines[0]!;
  const rail = () => netFloor(mainStrip(state)) + HOIST_RAIL.top;

  beforeEach(() => {
    state = structuredClone(stateWith({
      phase: 'loop', sectionsPerMinute: 30,
      machines: [{ kind: 'planter', run: 'stage', bay: 2 }, { kind: 'shepherd', run: 'floor', bay: 6 }, { kind: 'flocker', run: 'stage', bay: 1 }],
    })) as SimState;
    nets = new Nets();
    parent = new Object3D();
    hoists = new Hoists(parent, nets as never);
    now = 0;
    step();
  });

  function step(events: readonly SimEvent[] = [], { passed = 1, away = false } = {}) {
    now += passed;
    return hoists.sync(state, { now, passed }, events, away);
  }

  const wait = (seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) { step(); each(); }
  };

  const hoisted = (bay: number, machine = planter()): ThingHoisted => ({ type: 'thing-hoisted', thing: 'tree', strip: 'near', bay, machineId: machine.id });

  /** Where the carts are, in the order of the machines. */
  function carts(): Vector3[] {
    const mesh = parent.children[2] as InstancedMesh;
    return Array.from({ length: mesh.count }, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      return spot.setFromMatrixPosition(matrix).clone();
    });
  }

  it('gives one to every machine that sets things down', () => {
    expect(carts()).toHaveLength(2);
    const { elements } = findBay(state, planter())!.matrix;
    expect(carts()[0]!.x).toBeCloseTo(elements[12]! + HOIST_ARM['stage']!.lane);
    expect(carts()[0]!.y).toBeGreaterThan(elements[13]!);
  });

  it.each([0, 9])('fetches something from net %i, and comes back up', (bay) => {
    const home = carts()[0]!;
    step([hoisted(bay)]);
    expect(nets.owed).toBe(1);
    const x = findBay(state, { strip: 'near', run: 'return', bay })!.matrix.elements[12]!;
    let took: Vector3 | null = null;
    let last = home;
    wait(20, () => {
      const [cart] = carts();
      // It never jumps, whichever way it goes.
      expect(cart!.distanceTo(last)).toBeLessThan(1.1);
      last = cart!;
      if (nets.taken.length > 0) took ??= cart!;
    });
    expect(took!.x).toBeCloseTo(x);
    expect(took!.y).toBeCloseTo(rail());
    expect(carts()[0]!.distanceTo(home)).toBeLessThan(1e-6);
    expect(nets.owed).toBe(0);
    expect(step()).toHaveLength(0);
  });

  it('waits for what is still falling, but not for ever', () => {
    nets.since = 9 * TICKS_PER_SECOND;
    step([hoisted(4)]);
    wait(8.8);
    expect(nets.taken).toHaveLength(0);
    nets.since = Infinity;
    wait(15);
    expect(nets.taken).toHaveLength(0);
    expect(nets.owed).toBe(0);
  });

  it('brings several things at once', () => {
    step([hoisted(2), hoisted(3), hoisted(3)]);
    let most = 0;
    wait(20, () => { most = Math.max(most, step().length); });
    expect(most).toBe(3);
    expect(nets.taken.map(({ bay }) => bay).sort()).toEqual([2, 3, 3]);
  });

  it('never lets two carts meet on the rail', () => {
    let both = 0;
    for (let i = 0; i < 60; i++) {
      // First each on its own side, and then across each other's way.
      const [one, two] = i < 30 ? [i % 4, 5 + (i % 5)] : [(i * 7) % 10, (i * 3) % 10];
      step([hoisted(one), hoisted(two, state.machines[1]!)]);
      wait(2, () => {
        const low = carts().filter(({ y }) => y < rail() + CART.ring);
        if (low.length < 2) return;
        both++;
        expect(Math.abs(low[0]!.x - low[1]!.x)).toBeGreaterThan(2 * CART.long);
      });
    }
    // Otherwise the test would say nothing.
    expect(both).toBeGreaterThan(100);
  });

  it('owes nothing once it is overrun, loaded, asleep or watching a scene', () => {
    const busy = () => {
      for (let i = 0; i < 20; i++) step([hoisted(i % 10)]);
      wait(4);
    };
    for (const interrupt of [
      () => step([hoisted(1)], { passed: 400 }),
      () => { state = structuredClone(state); step([hoisted(1)]); },
      () => step([hoisted(1)], { away: true }),
      () => { state.machines.shift(); step(); },
    ]) {
      busy();
      expect(nets.owed).toBeGreaterThan(0);
      interrupt();
      expect(nets.owed).toBe(0);
      expect(step()).toHaveLength(0);
      for (const { y } of carts()) expect(y).toBeGreaterThan(rail() + 5);
    }
  });

  it('draws nothing before the splice, and while a scene is on', () => {
    step([], { away: true });
    expect(carts()).toHaveLength(0);
    state = structuredClone(stateWith({ phase: 'undercroft', sectionsPerMinute: 30, machines: [{ kind: 'planter', run: 'floor', bay: 2 }] })) as SimState;
    step();
    expect(carts()).toHaveLength(0);
  });
});
