import { Box3, Matrix4, Vector3 } from 'three';
import type { BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { getModel } from '../models/registry.ts';
import { Simulation, THINGS, cellCount, slotAt, stateWith } from '../sim/index.ts';
import type { Layout, Strip, ThingFell } from '../sim/index.ts';
import { fallLasts, fallPose, fallTime } from '../techart/effects/index.ts';
import type { Fall } from '../techart/effects/index.ts';
import { NET } from '../models/parts/shed-measures.ts';
import { Arrivals, FELL, KINDS, standAt } from './arrivals.ts';
import { baysOf } from './bays.ts';
import { drop } from './falls.ts';
import { travelOf } from './motion.ts';
import { netFloor } from './net-loads.ts';
import { worksOf } from './works.ts';

const { geometry } = getModel('tree').parts[0]!;
const kindOf = (thing: string) => KINDS.findIndex(({ field }) => field === thing);

interface Seen {
  event: ThingFell;
  fall: Fall;
}

/** Plays a factory, some ticks to a frame, and collects every fall of one strip. */
function play(layout: Layout, seconds: number, ticksPerFrame: number, which = 0): { sim: Simulation; seen: Seen[] } {
  const sim = new Simulation(stateWith(layout));
  sim.fastForward(4000);
  const strip = sim.state.strips[which]!;
  const arrivals = new Arrivals(strip);
  const notice = () => {
    for (const [k, { field }] of KINDS.entries()) {
      for (let slot = 0; slot < cellCount(strip); slot++) {
        const stands = strip.land[field][slot] !== 0;
        if (stands !== arrivals.stood(slot, k)) stands ? arrivals.arrive(slot, k, 0) : arrivals.leave(slot, k, 0);
      }
    }
  };
  notice();
  const seen: Seen[] = [];
  for (let tick = 0; tick < seconds * 20; tick += ticksPerFrame) {
    for (let i = 0; i < ticksPerFrame; i++) sim.step();
    for (const event of sim.takeEvents()) {
      if (event.type !== 'thing-fell' || event.strip !== strip.id) continue;
      const falls: Fall[] = [];
      const scene = { strip, arrivals, travel: travelOf(strip, 1), now: sim.state.tick, shapeOf: () => geometry };
      const answer = drop(event, scene, { add: (fall) => falls.push({ ...fall, from: fall.from.clone(), to: fall.to.clone() }) });
      expect(answer, `${event.thing} from ${event.place}`).not.toBeNull();
      seen.push({ event, fall: falls[0]! });
    }
    notice();
  }
  return { sim, seen };
}

const shaking: Layout = {
  phase: 'loop',
  sectionsPerMinute: 54,
  machines: [
    { kind: 'flocker', run: 'floor', bay: 0 },
    { kind: 'planter', run: 'floor', bay: 1 },
    { kind: 'shepherd', run: 'floor', bay: 7 },
    { kind: 'shaker', run: 'ceiling', bay: 4, pegs: '10101010' },
    { kind: 'shaker', run: 'return', bay: 3 },
    { kind: 'flocker', run: 'stage', bay: 0 },
    { kind: 'planter', run: 'stage', bay: 1 },
  ],
};

describe.each([1, 3])('things that fall, with %i ticks to a frame', (ticksPerFrame) => {
  const { sim, seen } = play(shaking, 60, ticksPerFrame);
  const strip = sim.state.strips[0]!;

  it('are all found, whatever they fall onto', () => {
    expect(new Set(seen.map(({ event }) => event.onto))).toEqual(new Set(['land', 'boards', 'net']));
  });

  it('let go close to the place that the simulation names, and come down', () => {
    for (const { event, fall } of seen) {
      const middle = standAt(strip, travelOf(strip, 1), { along: travelOf(strip, 1) - event.place - 0.5, across: 0, rise: 0, turn: 0, scale: 1, variety: 0, tone: 0 }, new Matrix4());
      const [from, to, named] = [fall.from, fall.to, middle].map((matrix) => new Vector3().setFromMatrixPosition(matrix));
      // Up to a cell for where it stands in its own, and one for each tick since at full speed.
      expect(Math.hypot(from!.x - named!.x, from!.y - named!.y)).toBeLessThan(2.6);
      expect(to!.y).toBeLessThan(from!.y - 1);
    }
  });

  it('land in the net under their bay', () => {
    const nets = seen.filter(({ event }) => event.onto === 'net');
    expect(nets.length).toBeGreaterThan(0);
    for (const { event, fall } of nets) {
      const { matrix } = baysOf(strip).find(({ run, bay }) => run === 'return' && bay === event.at)!;
      const under = matrix.elements[13]! - fall.to.elements[13]!;
      // As far under the run as a net hangs, and not somewhere under the floor of the cellar.
      expect(under).toBeGreaterThan(NET.sag);
      expect(under).toBeLessThan(8);
    }
  });

  it('find the nets of both strips at one height', () => {
    const { strips } = new Simulation(stateWith({ ...shaking, mountains: [] })).state;
    expect(strips).toHaveLength(2);
    expect(netFloor(strips[1]!)).toBeCloseTo(netFloor(strips[0]!));
  });
});

describe('a thing that comes down on the land', () => {
  it('is the same one, and stands up only when the fall is over', () => {
    const sim = new Simulation(stateWith(shaking));
    sim.fastForward(4000);
    const strip = structuredClone(sim.state.strips[0]!) as Strip;
    const k = kindOf('tree');
    const arrivals = new Arrivals(strip);
    const place = 156, at = 35;
    const source = slotAt(strip, place), landing = slotAt(strip, at);
    for (const thing of THINGS) strip.land[thing][landing] = strip.land[thing][source] = 0;
    strip.land.tree[landing] = 1;
    arrivals.arrive(source, k, 0);
    const { variety, tone, scale } = { ...arrivals.stand(strip, source, k) };

    const event: ThingFell = { type: 'thing-fell', thing: 'tree', cause: 'shaken', strip: strip.id, place, onto: 'land', at };
    const fall = drop(event, { strip, arrivals, travel: travelOf(strip, 1), now: 100, shapeOf: () => geometry }, { add: () => undefined })!;
    expect(arrivals.stood(source, k)).toBe(false);
    expect(arrivals.stood(landing, k)).toBe(true);
    expect(arrivals.life(landing, k).born).toBeCloseTo(100 + fallLasts(fall) * 20);
    expect(arrivals.life(landing, k).comes).toBe(FELL);
    const stand = arrivals.stand(strip, landing, k);
    expect([stand.variety, stand.tone, stand.scale]).toEqual([variety, tone, scale]);
  });
});

describe('what a plough shoves off', () => {
  const tree = geometry.getAttribute('position') as BufferAttribute;
  const shoved = { kind: 'crimper', pegs: '11111111', fitting: 'plough' } as const;
  const forest = [{ kind: 'flocker', run: 'floor', bay: 1 }, { kind: 'planter', run: 'floor', bay: 3 }] as const;
  /** From the land to the far side of the line shaft behind it, and how far that reaches to the audience. */
  const WORKS = { deep: 1.4, front: 4.7 };

  it.each<[string, number, Layout]>([
    ['from the floor', 0, { phase: 'loop', sectionsPerMinute: 30, machines: [{ ...shoved, run: 'floor', bay: 7 }, ...forest] }],
    ['from the stage, beside the train', 0, { phase: 'loop', sectionsPerMinute: 30, machines: [{ ...shoved, run: 'stage', bay: 3 }, ...forest] }],
    ['from the mountains, through the gap', 1, {
      phase: 'loop', sectionsPerMinute: 30, machines: [],
      mountains: [{ ...shoved, run: 'stage', bay: 3 }, { kind: 'flocker', run: 'stage', bay: 0 }, { kind: 'planter', run: 'stage', bay: 1 }],
    }],
  ])('%s, goes over the rail and down in front of all works below, into the net', (_, which, layout) => {
    const { sim, seen } = play(layout, 20, 1, which);
    const { solids } = worksOf(sim.state);
    const [near, far] = sim.state.strips;
    const runs = sim.state.strips.flatMap((strip) => [...new Map(baysOf(strip).map((bay) => [bay.run, bay])).values()])
      .map(({ matrix, hanging, run }) => ({ run, height: matrix.elements[13]!, behind: hanging ? 1 : -1 }));
    const box = new Box3(), at = new Matrix4();
    expect(seen.length).toBeGreaterThan(5);
    for (const { event, fall } of seen) {
      expect([event.cause, event.onto]).toEqual(['shaken', 'net']);
      const top = fall.from.elements[13]!;
      const lands = fallTime(fall.from, fall.to, fall.over);
      let highest = 0;
      for (let t = 0; t < lands; t += 1 / 60) {
        expect(fallPose(fall, t, at)).toBe(true);
        box.setFromBufferAttribute(tree).applyMatrix4(at);
        highest = Math.max(highest, box.min.y - top);
        for (const { min, max } of solids) expect(box.intersectsBox(new Box3(new Vector3().copy(min), new Vector3().copy(max))), 'in the train').toBe(false);
        for (const { run, height, behind } of runs) {
          const [low, high] = [height, height + behind * WORKS.deep].sort((a, b) => a - b) as [number, number];
          // Over the land that it stood on it is still on its way out.
          if (high > top + 1 || box.max.y < low || box.min.y > (height > top - 1 ? height - 0.6 : high)) continue;
          if (which === 0) expect(box.min.z, `at the run called ${run}, after ${t} s`).toBeGreaterThan(near!.path.z + WORKS.front);
          else {
            expect(box.max.z, 'to the works in front').toBeLessThan(near!.path.z - 3);
            expect(box.min.z, 'to the land that it came from').toBeGreaterThan(far!.path.z + 2);
          }
        }
      }
      expect(highest, 'over the rail').toBeGreaterThan(0.6);
      // It lands where it goes on to lie, without a jump.
      const [before, after] = [lands - 1e-6, lands + 1e-6].map((t) => (fallPose(fall, t, at), new Vector3().setFromMatrixPosition(at)));
      expect(before!.distanceTo(after!)).toBeLessThan(0.05);
    }
  });

  it('just falls from land that hangs', () => {
    const { seen } = play({ phase: 'loop', sectionsPerMinute: 30, machines: [{ ...shoved, run: 'ceiling', bay: 4 }, ...forest] }, 20, 1);
    expect(seen.length).toBeGreaterThan(5);
    for (const { fall } of seen) expect(fall.over).toBeUndefined();
  });
});
