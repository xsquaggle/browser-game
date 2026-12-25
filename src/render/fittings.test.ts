import { Group, InstancedMesh, Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { CELLS_PER_SECTION, Simulation, stateWith } from '../sim/index.ts';
import type { Feel, MachineBeat, Placed } from '../sim/index.ts';
import { FITTED, TAKEN_OFF, backwards, hangs, hookHangs, takesIt } from '../techart/fitting-moment.ts';
import { findBay } from './bays.ts';
import { Fittings } from './fittings.ts';
import type { Tops } from './fittings.ts';
import { PLAIN_LOOK } from './instance-pool.ts';
import { MachineMotions } from './motion.ts';

const STRIKE_AT = 0.25;
/** Frames to a tick. */
const FRAMES = 4;

interface Start {
  slot: number;
  height: number;
}

/** A factory with one machine that is looked at, and what its fitting shows on every frame. */
class Watched {
  readonly sim: Simulation;
  readonly parent = new Group();
  /** What was given a start on the last frame. */
  started: Start | null = null;
  ducking = 0;
  readonly #fittings: Fittings;
  readonly #motions = new MachineMotions({ spotOf: () => null });
  #last: number;

  constructor(machine: Partial<Placed>) {
    this.sim = new Simulation(stateWith({
      phase: 'undercroft', sectionsPerMinute: 24,
      machines: [
        { kind: 'planter', run: 'floor', bay: 5, pegs: '11101101', ...machine },
        { kind: 'crimper', run: 'floor', bay: 0, pegs: '11001100' },
        { kind: 'flocker', run: 'floor', bay: 1 },
        { kind: 'flocker', run: 'floor', bay: 2 },
      ],
    }));
    this.sim.fastForward(1200);
    this.sim.takeEvents();
    this.#last = this.sim.state.tick;
    const land: Tops = {
      headroom: { under: () => { this.ducking += 1; }, start: (_row, _strip, _bay, slot, _cells, height) => { this.started = { slot, height }; } },
      topOf: (_strip, slot) => (slot % 3) / 2,
    };
    this.#fittings = new Fittings(this.parent, land);
  }

  get machine() {
    return this.sim.state.machines[0]!;
  }

  set charge(charge: number) {
    (this.sim.state.machines[0] as { charge: number }).charge = charge;
  }

  /** Draws one frame, so far into the last tick, and says what the fitting has been told. */
  look(alpha: number, seconds = 0.0125) {
    const { state } = this.sim;
    const strip = state.strips[0]!;
    const now = state.tick - 1 + alpha;
    const moment = { now, passed: Math.max(0, now - this.#last) };
    this.#last = Math.max(this.#last, now);
    this.started = null;
    this.#motions.sync(state);
    this.#fittings.begin(state, moment, seconds);
    const bay = findBay(state, this.machine)!;
    const input = this.#motions.input(this.machine, strip, bay.place, state.tick, alpha, moment, STRIKE_AT);
    this.#fittings.add(this.machine, 0, strip, bay, STRIKE_AT, bay.matrix, input, PLAIN_LOOK, true);
    this.#fittings.end();
    return { ...input };
  }

  /** Plays on, and hands over every frame together with what the simulation has reported on that tick. */
  play(seconds: number, see: (frame: ReturnType<Watched['look']>, beat: MachineBeat | undefined, alpha: number) => void): void {
    for (let tick = 0; tick < seconds * 20; tick++) {
      this.sim.step();
      const beat = this.sim.takeEvents().find((event) => event.type === 'machine-beat' && event.machineId === this.machine.id) as MachineBeat | undefined;
      for (let i = 0; i < FRAMES; i++) see(this.look(i / FRAMES), beat, i / FRAMES);
    }
  }

  /** How many copies of anything are on the screen. */
  drawn(): number {
    return this.parent.children.reduce((sum, child) => sum + (child as InstancedMesh).count, 0);
  }
}

describe('the arm of a feeler', () => {
  it.each(['clear', 'taken', 'hill', 'flat'] satisfies Feel[])('is down for every cell that may be struck when it feels for %s, and up for all others', (feels) => {
    const watched = new Watched({ fitting: 'feeler', feels });
    const beats = new Map<number, MachineBeat>();
    const seen = { down: 0, up: 0 };
    let before = watched.look(1);
    watched.play(30, (frame, beat) => {
      if (beat) beats.set(beat.step, beat);
      // Contact lies between these two frames.
      if (Math.floor(frame.travel - STRIKE_AT) > Math.floor(before.travel - STRIKE_AT)) {
        const outcome = beats.get(Math.floor(frame.travel - STRIKE_AT))?.outcome;
        if (outcome) {
          const may = outcome !== 'held' && outcome !== 'off';
          expect(before.found, outcome).toBeCloseTo(may ? 1 : 0, 5);
          seen[may ? 'down' : 'up'] += 1;
        }
      }
      // In the first half of a beat it still shows what the last one was.
      if (frame.beat < 0.45 && before.beat < frame.beat) expect(frame.found).toBe(before.found);
      before = frame;
    });
    expect(seen.up).toBeGreaterThan(0);
    expect(seen.down).toBeGreaterThan(feels === 'taken' ? -1 : 0);
  });

  it('is where it belongs from the first frame on', () => {
    for (let ticks = 0; ticks < 12; ticks++) {
      const watched = new Watched({ fitting: 'feeler', feels: 'hill' });
      watched.sim.fastForward(ticks);
      expect([0, 1]).toContain(watched.look(0.5).found);
    }
  });

  it('comes with a roller that goes up and down without a jump, and what is too tall ducks', () => {
    const watched = new Watched({ fitting: 'feeler' });
    let before = watched.look(1);
    let highest = 0;
    watched.play(10, (frame) => {
      expect(Math.abs(frame.under - before.under)).toBeLessThan(1.7 * (frame.travel - before.travel) + 1e-6);
      highest = Math.max(highest, frame.under);
      before = frame;
    });
    expect(highest).toBeCloseTo(1);
    expect(watched.ducking).toBeGreaterThan(0);
  });
});

describe('a mallet', () => {
  it('gives a start to what its machine has just set, and to nothing else', () => {
    const watched = new Watched({ fitting: 'mallet' });
    const { land } = watched.sim.state.strips[0]!;
    let trees = Uint8Array.from(land.tree, Number);
    const planted: number[] = [];
    const started = new Map<number, { frames: number; highest: number }>();
    watched.play(30, () => {
      for (const [slot, tree] of land.tree.entries()) if (tree !== 0 && trees[slot] === 0) planted.push(slot);
      trees = Uint8Array.from(land.tree, Number);
      if (!watched.started) return;
      const { slot, height } = watched.started;
      // The simulation may be one tree ahead of what is seen.
      expect(planted.slice(-2), 'the slot').toContain(slot);
      const { frames, highest } = started.get(slot) ?? { frames: 0, highest: 0 };
      started.set(slot, { frames: frames + 1, highest: Math.max(highest, height) });
    });
    expect(started.size).toBeGreaterThan(10);
    // The last one may still be to come.
    expect(planted.length - started.size).toBeLessThanOrEqual(1);
    // The first and the last may have been seen only in part.
    for (const { frames, highest } of [...started.values()].slice(1, -1)) {
      expect(highest).toBeGreaterThan(0.045);
      expect(highest).toBeLessThanOrEqual(0.05);
      expect(frames * 0.0125).toBeCloseTo(0.15, 1);
    }
  });
});

describe('a mallet that has just been bought', () => {
  it('waits until it is bolted on, and lands for the first time after the next blow', () => {
    const watched = new Watched({});
    (watched.sim.state as { money: number }).money = 1e6;
    watched.look(1);
    watched.sim.dispatch({ type: 'fit', machineId: watched.machine.id, id: 'mallet' });
    let blows = 0;
    let before = 1e6;
    watched.play(6, ({ sinceFitted, cellsSinceStrike }) => {
      if (sinceFitted < FITTED.shakes) expect(cellsSinceStrike).toBe(1e6);
      else if (cellsSinceStrike < before) {
        expect(cellsSinceStrike, 'from its beginning').toBeLessThan(0.1);
        blows += 1;
      }
      before = cellsSinceStrike;
    });
    expect(blows).toBeGreaterThan(3);
  });
});

describe('a flywheel', () => {
  it('turns as fast as it is full, and stands while the game is paused', () => {
    const watched = new Watched({ fitting: 'flywheel', pegs: '00000000' });
    watched.charge = 6 * CELLS_PER_SECTION;
    const from = watched.look(1);
    expect(from.stored).toBe(1);
    expect(watched.look(1, 5).spun).toBe(from.spun);
    let turned = 0;
    let before = from.spun;
    watched.play(2, ({ spun }) => {
      turned += (spun - before + Math.PI * 2) % (Math.PI * 2);
      before = spun;
    });
    expect(turned / (Math.PI * 2)).toBeCloseTo(3, 1);
  });

  it('does not turn while it is empty', () => {
    const watched = new Watched({ fitting: 'flywheel', pegs: '00000000' });
    watched.charge = 0;
    const { stored, spun } = watched.look(1);
    expect(stored).toBe(0);
    expect(watched.look(1).spun).toBe(spun);
  });
});

describe('putting one on', () => {
  it('takes its time, also while the game is paused, and leaves nothing behind', () => {
    const watched = new Watched({});
    (watched.sim.state as { money: number }).money = 1e6;
    watched.look(1);
    expect(watched.drawn()).toBe(0);
    watched.sim.dispatch({ type: 'fit', machineId: watched.machine.id, id: 'feeler' });
    expect(watched.look(1, 0).sinceFitted).toBe(0);
    expect(watched.look(1, 0.3).sinceFitted).toBeCloseTo(0.3);
    // The hook has a rope.
    const withHook = watched.drawn();
    for (let i = 0; i < 20; i++) watched.look(1, 0.1);
    expect(watched.drawn()).toBe(withHook - 2);

    // The old one leaves while the new one comes.
    watched.sim.dispatch({ type: 'fit', machineId: watched.machine.id, id: 'flywheel' });
    watched.look(1, 0.1);
    const both = watched.drawn();
    watched.sim.dispatch({ type: 'fit', machineId: watched.machine.id, id: null });
    for (let i = 0; i < 20; i++) watched.look(1, 0.1);
    expect(both).toBeGreaterThan(withHook);
    expect(watched.drawn()).toBe(0);
  });

  it('is over and done with after loading', () => {
    const watched = new Watched({ fitting: 'mallet' });
    expect(watched.look(1).sinceFitted).toBeGreaterThan(1000);
    expect(takesIt(1000)).toEqual({ up: expect.closeTo(0), tilt: 0 });
  });

  it('hangs on its hook until it is seated, and comes off the way it went on', () => {
    for (let t = 0; t <= FITTED.seated; t += 0.05) expect(hookHangs(t)).toBe(hangs(t));
    expect(hangs(FITTED.seated)).toBe(0);
    expect(hookHangs(FITTED.seated + 0.5)).toBeGreaterThan(3);
    // Both nuts are on at first, the second comes off first, and then it lifts.
    expect(backwards(0)).toBeCloseTo(FITTED.nuts[1] + FITTED.bites);
    expect(backwards(TAKEN_OFF.lifts)).toBeCloseTo(FITTED.seated);
    expect(backwards(TAKEN_OFF.gone)).toBeCloseTo(0);
    for (let t = 0; t < 1; t += 0.05) expect(backwards(t + 0.05)).toBeLessThanOrEqual(backwards(t) + 1e-9);
  });
});

it('draws all that machines carry in few draw calls', () => {
  const kinds = ['feeler', 'mallet', 'flywheel'] as const;
  const parent = new Group();
  const sim = new Simulation(stateWith({ phase: 'undercroft', sectionsPerMinute: 24, machines: kinds.map((fitting, bay) => ({ kind: 'planter', run: 'floor', bay, fitting })) }));
  const fittings = new Fittings(parent, { headroom: { under: () => {}, start: () => {} }, topOf: () => 0 });
  const motions = new MachineMotions({ spotOf: () => null });
  const { state } = sim;
  motions.sync(state);
  fittings.begin(state, { now: 0, passed: 0 }, 0);
  for (const machine of state.machines) {
    const bay = findBay(state, machine)!;
    const input = motions.input(machine, state.strips[0]!, bay.place, 0, 1, { now: 0, passed: 0 }, 0);
    fittings.add(machine, 0, state.strips[0]!, bay, 0, new Matrix4(), input, PLAIN_LOOK, true);
  }
  fittings.end();
  const seen = parent.children.filter(({ visible }) => visible) as InstancedMesh[];
  // Rendering has given them this many, shadows included.
  expect(seen.length + seen.filter(({ castShadow }) => castShadow).length).toBeLessThanOrEqual(12);
});
