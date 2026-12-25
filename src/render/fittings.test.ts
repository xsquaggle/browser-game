import { DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BAY, STRIP_THICKNESS } from '../models/measures.ts';
import { getModel } from '../models/registry.ts';
import { BEATER, NECK } from '../models/shaker.model.ts';
import { Simulation, pegAt, stateWith } from '../sim/index.ts';
import type { Feel, MachineBeat, Placed } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import type { AnimationInput } from '../techart/animation.ts';
import { FELT, UPRIGHT } from '../techart/animations/felt.animation.ts';
import { FITTED, TAKEN_OFF, backwards, hangs, hookHangs, takesIt } from '../techart/fitting-moment.ts';
import { findBay } from './bays.ts';
import { Fittings } from './fittings.ts';
import type { Tops } from './fittings.ts';
import { PLAIN_LOOK } from './instance-pool.ts';
import { MachineMotions, idleInput } from './motion.ts';
import { Rig } from './rig.ts';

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

  constructor(machine: Partial<Placed>, ...others: Placed[]) {
    this.sim = new Simulation(stateWith({
      phase: machine.fitting === 'plough' ? 'loop' : 'undercroft', sectionsPerMinute: 24,
      machines: [
        { kind: 'planter', run: 'floor', bay: 5, pegs: '11101101', ...machine },
        { kind: 'crimper', run: 'floor', bay: 0, pegs: '11001100' },
        { kind: 'flocker', run: 'floor', bay: 1 },
        { kind: 'flocker', run: 'floor', bay: 2 },
        ...others,
      ],
    }));
    this.sim.fastForward(1200);
    this.sim.takeEvents();
    this.#last = this.sim.state.tick;
    const land: Tops = {
      headroom: { under: () => { this.ducking += 1; }, start: (_row, _strip, _bay, slot, _cells, height) => { this.started = { slot, height }; } },
      topOf: (_strip, slot) => (slot % 3) / 2,
      groundOf: () => 0,
    };
    this.#fittings = new Fittings(this.parent, land);
  }

  get machine() {
    return this.sim.state.machines[0]!;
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

describe('the blade of a plough', () => {
  const forest: Placed = { kind: 'planter', run: 'floor', bay: 3, pegs: '11111111' };
  const plough = { kind: 'crimper', bay: 6, pegs: '11110000', fitting: 'plough' } as const;

  it('is down before anything is shoved off, and lifted clear of what may stay', () => {
    const watched = new Watched(plough, forest);
    let shoved = 0;
    let highest = 1;
    let before = watched.look(1);
    for (let tick = 0; tick < 600; tick++) {
      watched.sim.step();
      const fell = watched.sim.takeEvents().some((event) => event.type === 'thing-fell');
      for (let i = 0; i < FRAMES; i++) {
        const frame = watched.look(i / FRAMES);
        // It bounces a little.
        if (fell) expect(frame.found).toBeGreaterThan(0.9);
        expect(Math.abs(frame.found - before.found), 'a jump').toBeLessThan(0.13);
        highest = Math.min(highest, frame.found);
        before = frame;
      }
      shoved += Number(fell);
    }
    expect(shoved).toBeGreaterThan(20);
    expect(highest).toBeLessThan(0.05);
  });

  it.each([12, 24, 40])('touches the land on the beat that the sound knocks on, at %i sections a minute', (sectionsPerMinute) => {
    const watched = new Watched({ ...plough, pegs: '11000000' }, forest);
    watched.sim.dispatch({ type: 'set-speed', sectionsPerMinute });
    const [strip] = watched.sim.state.strips;
    const inUnder = () => watched.machine.pegs[pegAt(strip!, findBay(watched.sim.state, watched.machine)!.place - 5)];
    const knocks: number[] = [], landed: number[] = [];
    let before = watched.look(1).found;
    for (let tick = 0; tick < 3000; tick++) {
      const was = inUnder();
      watched.sim.step();
      if (inUnder() && !was) knocks.push(tick);
      for (let i = 0; i < FRAMES; i++) {
        const { found } = watched.look(i / FRAMES);
        if (found > 0.93 && before <= 0.93 && !(tick - landed.at(-1)! < 8)) landed.push(tick + i / FRAMES);
        before = found;
      }
    }
    expect(knocks.length).toBeGreaterThan(2);
    for (const knock of knocks.slice(1, -1)) expect(Math.min(...landed.map((land) => Math.abs(land - knock))), `ticks from ${knock}`).toBeLessThanOrEqual(1.5);
  });

  it('moves the same way however many frames there are', () => {
    const [coarse, fine] = [1, 6].map((frames) => {
      const watched = new Watched(plough, forest);
      watched.look(1);
      return Array.from({ length: 120 }, () => {
        watched.sim.step();
        for (let i = 1; i < frames; i++) watched.look(i / frames);
        return watched.look(1).found;
      });
    });
    for (const [i, found] of coarse!.entries()) expect(Math.abs(found - fine![i]!), `tick ${i}`).toBeLessThan(0.12);
  });

  it('is where it belongs from the first frame on', () => {
    for (let ticks = 0; ticks < 40; ticks += 3) {
      const watched = new Watched(plough, forest);
      watched.sim.fastForward(ticks);
      const { sim: { state: { strips: [strip] } }, machine } = watched;
      const under = machine.pegs[pegAt(strip!, findBay(watched.sim.state, machine)!.place - 5)];
      const { found } = watched.look(0.5);
      expect(found === 0 || found === 1).toBe(true);
      if (under) expect(found).toBe(1);
    }
  });
});

describe('the nose of a plough', () => {
  const CELL = 0.08;
  /** The furthest that these parts reach along the strip, seen from there, over a grid across it. */
  const seen = (id: string, side: 1 | -1, wanted: RegExp, inputs: readonly Partial<AnimationInput>[]) => {
    const { parts } = getModel(id);
    const rig = new Rig(parts, getAnimation(id));
    const furthest = new Map<string, number>();
    const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
    const at = new Vector3();
    for (const input of inputs) {
      rig.pose(new Matrix4(), { ...idleInput(), ...input });
      for (const [i, { name, geometry }] of parts.entries()) {
        if (!wanted.test(name)) continue;
        const position = geometry.getAttribute('position');
        const count = geometry.index?.count ?? position.count;
        for (let k = 0; k < count; k += 3) {
          corners.forEach((corner, n) => corner.fromBufferAttribute(position as never, geometry.index?.getX(k + n) ?? k + n).applyMatrix4(rig.poses[i]!));
          const [a, b, c] = corners;
          if (Math.max(side * a.x, side * b.x, side * c.x) < 1) continue;
          const steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / CELL));
          for (let u = 0; u <= steps; u++) {
            for (let v = 0; v <= steps - u; v++) {
              at.copy(a).multiplyScalar(1 - (u + v) / steps).addScaledVector(b, u / steps).addScaledVector(c, v / steps);
              const key = `${Math.round(at.y / CELL)} ${Math.round(at.z / CELL)}`;
              furthest.set(key, Math.max(furthest.get(key) ?? -Infinity, side * at.x));
            }
          }
        }
      }
    }
    return furthest;
  };
  const nose = seen('plough', -1, /^(blade|shaft)$/, Array.from({ length: 9 }, (_, i) => ({ found: i / 8 })));
  const stroke = Array.from({ length: 9 }, (_, i) => i / 8).map((t) => ({ beat: t, charge: t, sinceStrike: t, cellsSinceStrike: t, striking: 1, phase: t, travel: t * 8 }));

  it.each(['crimper', 'flocker', 'planter', 'shepherd', 'village-press', 'weather-loft', 'shaker'])('stays clear of a %s in the next bay, wherever the blade is', (id) => {
    let gap = Infinity;
    for (const [key, x] of seen(id, 1, /./, stroke)) gap = Math.min(gap, BAY - x - (nose.get(key) ?? -Infinity));
    expect(gap).toBeGreaterThan(0.05);
  });
});

describe('mittens of felt', () => {
  const [shaker, felt] = ['shaker', 'felt'].map((id) => ({ parts: getModel(id).parts, rig: new Rig(getModel(id).parts, getAnimation(id)) })) as [Skin, Skin];
  interface Skin { parts: ReturnType<typeof getModel>['parts']; rig: Rig }
  /** One stroke of both beaters, from a blow to the next. */
  const stroke = Array.from({ length: 61 }, (_, i) => ({ ...idleInput(), padded: 1, charge: i / 60, sinceStrike: (i / 60) * 1.2, beat: i / 60, striking: 1 }));
  const at = new Vector3();
  const reach = ({ parts, rig }: Skin, wanted: string) => {
    const y = { min: Infinity, max: -Infinity };
    for (const [i, { name, geometry }] of parts.entries()) {
      if (!name.startsWith(wanted)) continue;
      const position = geometry.getAttribute('position');
      for (let k = 0; k < position.count; k++) {
        at.fromBufferAttribute(position as never, k).applyMatrix4(rig.poses[i]!);
        y.min = Math.min(y.min, at.y);
        y.max = Math.max(y.max, at.y);
      }
    }
    return y;
  };
  const highest = (skin: Skin, wanted: string) => reach(skin, wanted).max;
  const lowest = (skin: Skin, wanted: string) => reach(skin, wanted).min;

  it('are cut to the measures of the beaters', () => {
    const [x, z] = [NECK[0] - BEATER.hub, NECK[1]];
    expect(FELT.neck).toBeCloseTo(-z, 3);
    expect(FELT.aside).toBeCloseTo(Math.atan2(x, -z), 3);
    expect([FELT.sink, UPRIGHT]).toEqual([BEATER.sink, BEATER.tilt]);
  });

  it('cover the canes, also when they are squashed', () => {
    const ray = new Raycaster();
    const wool = new Mesh(felt.parts[0]!.geometry, new MeshBasicMaterial({ side: DoubleSide }));
    for (const input of stroke.filter((_, i) => i % 6 === 0)) {
      for (const { rig } of [shaker, felt]) rig.pose(new Matrix4(), input);
      for (const name of ['first', 'second']) {
        const head = shaker.parts.findIndex((part) => part.name === `head-${name}`);
        wool.matrixWorld.copy(felt.rig.poses[felt.parts.findIndex((part) => part.name === `mitten-${name}`)]!);
        const away = new Vector3().setFromMatrixColumn(wool.matrixWorld, 1).normalize();
        const canes = shaker.parts[head]!.geometry.getAttribute('position');
        // Nobody sees the side that lies on the slats.
        const sides = wool.matrixWorld.getMaxScaleOnAxis() > 1.001 ? [name === 'first' ? 1 : -1] : [1, -1];
        let bare = 0, looked = 0;
        for (let k = 0; k < canes.count; k += 41, looked += 1) {
          at.fromBufferAttribute(canes as never, k).applyMatrix4(shaker.rig.poses[head]!);
          for (const side of sides) {
            ray.set(at, away.clone().multiplyScalar(side));
            if (ray.intersectObject(wool).length === 0) bare += 1;
          }
        }
        expect(bare / looked, `${name}, ${input.charge}`).toBeLessThan(0.02);
      }
    }
  });

  it('lie flat on the slats at the blow, and never come through them', () => {
    felt.rig.pose(new Matrix4(), stroke[0]!);
    expect(highest(felt, 'mitten-first')).toBeCloseTo(BEATER.slats, 1);
    for (const input of stroke) {
      felt.rig.pose(new Matrix4(), input);
      expect(highest(felt, 'mitten')).toBeLessThan(-STRIP_THICKNESS / 2);
    }
  });

  it('take the rattle out of the beaters', () => {
    const after = (padded: number, since: number) => {
      shaker.rig.pose(new Matrix4(), { ...idleInput(), padded, charge: 0.02, sinceStrike: since });
      return lowest(shaker, 'head-first');
    };
    // The canes stand up while they bounce, and in felt they do not move.
    expect(after(0, 0.05)).toBeLessThan(after(0, 0) - 0.2);
    expect(after(1, 0.05)).toBeCloseTo(after(1, 0), 5);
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
    watched.sim.dispatch({ type: 'fit', machineId: watched.machine.id, id: 'mallet' });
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
  const parent = new Group();
  const sim = new Simulation(stateWith({
    phase: 'loop', sectionsPerMinute: 24,
    machines: [
      { kind: 'planter', run: 'floor', bay: 1, fitting: 'feeler' }, { kind: 'planter', run: 'floor', bay: 2, fitting: 'mallet' },
      { kind: 'crimper', run: 'floor', bay: 3, fitting: 'plough' }, { kind: 'shaker', run: 'ceiling', bay: 1, fitting: 'felt' },
    ],
  }));
  const fittings = new Fittings(parent, { headroom: { under: () => {}, start: () => {} }, topOf: () => 0, groundOf: () => 0 });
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
  expect(seen.length + seen.filter(({ castShadow }) => castShadow).length).toBeLessThanOrEqual(14);
});
