import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BERTH, NIGHT_COACH, NIGHT_FLOOR, PLACES } from '../models/parts/night-measures.ts';
import { getModel } from '../models/registry.ts';
import { Simulation, TICKS_PER_SECOND, stateWith } from '../sim/index.ts';
import type { NightSeen } from '../sim/index.ts';
import { getAnimation } from '../techart/animation.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';
import { lookForModel } from './looks.ts';
import { idleInput } from './motion.ts';
import { NIGHT, NightCarriage, hangAt } from './night.ts';
import { Rig } from './rig.ts';
import { NO_STAGING } from './staging.ts';
import { Sleepers, phaseOf, seatOf, sideOf } from './sleepers.ts';

const { state } = new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 20, night: 5, machines: [] }));
const without = new Simulation(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] })).state;
const seen = (because: NightSeen['because'], paid = 0) => ({ type: 'night-seen', because, paid }) as NightSeen;
const { width, body, eaves, roof, window: pane } = NIGHT_COACH;

/** Poses a sleeper in a carriage at `at`, `t` seconds into a mood, with a cap that hangs plumb, and hands out every part. */
function posed(place: (typeof PLACES)[number], at: Matrix4, mood: Mood = 'looking', t = 0) {
  const look = lookForModel(place.model);
  const { parts } = getModel(look.model);
  const rig = new Rig(parts, getAnimation(look.animation!));
  const world = at.clone().multiply(seatOf(place, new Matrix4()));
  const down = new Vector3(0, -1, 0).transformDirection(world.clone().invert());
  const phase = phaseOf(PLACES.indexOf(place));
  const sinceMood = Number.isFinite(MOODS[mood]) ? t : 1e6;
  rig.pose(world, { ...idleInput(), time: t, mood, moodBefore: mood, sinceMood, phase, side: sideOf(phase), hangs: down, trails: down });
  return parts.map(({ name, geometry }, i) => ({ name, pose: rig.poses[i]!, geometry }));
}

const MOST_OF_THE_TIME: readonly Mood[] = ['looking', 'bored', 'asleep'];
/** What happens to them, and what they do while they say something. */
const NOW_AND_THEN: readonly Mood[] = ['startled', 'delight', 'hop', 'applause', 'hat-up', 'puzzled', 'chat'];

describe('the places in the night carriage', () => {
  it('are for ten people with a voice and a model each', () => {
    expect(new Set(PLACES.map(({ hat }) => hat)).size).toBe(10);
    expect(new Set(PLACES.map(({ model }) => model)).size).toBe(10);
    expect(PLACES.map(({ hat }) => hat)).toEqual(expect.arrayContaining(['nightcap', 'curlers', 'eye-mask', 'bear']));
  });

  it('are behind the windows, from one end to the other', () => {
    const from = PLACES.map(({ x }) => x);
    expect(from).toEqual([...from].sort((a, b) => a - b));
    for (const { x } of PLACES) expect(pane.places.some((at) => Math.abs(at - x) < pane.width / 2 - 0.15), `${x}`).toBe(true);
  });

  it('keep everybody but the one who leans out inside the carriage, whatever they feel', () => {
    const over = new Matrix4().makeRotationZ(Math.PI);
    const back = over.clone().invert();
    const [x, front] = [body / 2, width / 2];
    const lamplight = new Box3(new Vector3(0.13 - x, NIGHT_FLOOR - 0.1, 0.32 - front), new Vector3(x - 0.13, NIGHT_FLOOR + eaves - 0.02, front - 0.09));
    const walls = lamplight.clone().expandByVector(new Vector3(0.1, 0, 0.03));
    for (const place of PLACES.filter(({ out }) => !out)) for (const mood of [...MOST_OF_THE_TIME, ...NOW_AND_THEN]) for (let t = 0; t < Math.min(9, MOODS[mood]); t += 0.3) {
      for (const { name, pose, geometry } of posed(place, over, mood, t)) {
        const box = new Box3().setFromBufferAttribute(geometry.clone().applyMatrix4(back.clone().multiply(pose)).getAttribute('position') as never);
        const room = MOST_OF_THE_TIME.includes(mood) ? lamplight : walls;
        expect(room.containsBox(box), `${place.hat}: ${name}, ${mood} at ${t}, ${[...box.min.toArray(), ...box.max.toArray()].map((v) => v.toFixed(2)).join(' ')}`).toBe(true);
      }
    }
  });

  it('let the two-metre cap hang clear of the roof, whatever its owner feels', () => {
    const over = new Matrix4().makeRotationZ(Math.PI);
    const back = over.clone().invert();
    const point = new Vector3();
    for (const mood of [...MOST_OF_THE_TIME, ...NOW_AND_THEN]) for (let t = 0; t < Math.min(9, MOODS[mood]); t += 0.3) {
      for (const { name, pose, geometry } of posed(PLACES.find(({ out }) => out)!, over, mood, t).filter(({ name }) => name === 'hat' || name.startsWith('tail'))) {
        const standing = back.clone().multiply(pose);
        const at = geometry.getAttribute('position') as never as { count: number };
        for (let i = 0; i < at.count; i++) {
          const { y, z } = point.fromBufferAttribute(at as never, i).applyMatrix4(standing);
          if (y > NIGHT_FLOOR + eaves - 0.06 && y < NIGHT_FLOOR + roof) expect(z, `${name}, ${mood} at ${t}`).toBeGreaterThan(width / 2 + 0.17);
        }
      }
    }
  });

  it('show heads in the windows, between the sill and the top', () => {
    for (const place of PLACES) {
      const head = posed(place, new Matrix4()).find(({ name }) => name === 'head')!;
      const y = new Vector3(0, 0.2, 0).applyMatrix4(head.pose).y - NIGHT_FLOOR;
      expect(y, place.hat).toBeGreaterThan(Math.max(BERTH, pane.height - pane.tall / 2));
      expect(y, place.hat).toBeLessThan(pane.height + pane.tall / 2);
    }
  });
});

describe('caps in the night carriage', () => {
  it('hang plumb at the tip while the crane turns it over', () => {
    for (let turned = 0.5; turned <= 1; turned += 0.125) {
      const at = hangAt(0, 0, { x: 0, y: 0, z: 0, turned, hung: false });
      for (const place of PLACES) {
        const tip = posed(place, at).filter(({ name }) => name.startsWith('tail')).at(-1);
        if (tip) expect(new Vector3(0, 1, 0).transformDirection(tip.pose).y, `${place.hat} at ${turned}`).toBeLessThan(-0.95);
      }
    }
  });

  it('end inside the windows, but for the one that is two metres long', () => {
    const at = hangAt(0, 0, undefined);
    for (const place of PLACES) {
      const lowest = Math.min(...posed(place, at).map(({ geometry, pose }) => new Box3().setFromBufferAttribute(geometry.clone().applyMatrix4(pose).getAttribute('position') as never).min.y));
      const under = NIGHT.roof - lowest;
      if (!place.out) expect(under, place.hat).toBeLessThan(-0.5);
      // Seen across the shed, and still clear of the cellar floor while the crane turns the carriage over.
      else expect(under > 0.5 && under < 1, `${under}`).toBe(true);
    }
  });

  /** Lets a few seconds pass over the same kind of land, and says how far the caps got off the plumb line in the last two. */
  function swing(because: NightSeen['because']): number {
    const parent = new Object3D();
    const [night, sleepers] = [new NightCarriage(), new Sleepers(parent)];
    let most = 0;
    for (let frame = 0; frame < 600; frame++) {
      const now = (frame / 60) * TICKS_PER_SECOND;
      night.sync(state, null, 0, now, 1 / 60, NO_STAGING);
      sleepers.sync(state, frame % 90 === 0 ? [seen(because, 3)] : [], night, { now, passed: TICKS_PER_SECOND / 60 }, 1 / 60);
      if (frame > 480) most = Math.max(most, ...sleepers.swings());
    }
    return most;
  }

  it('swing while new land comes past, and hardly stir over land that they know', () => {
    expect(swing('fresh')).toBeGreaterThan(0.25);
    expect(swing('seen-last-lap')).toBeLessThan(0.05);
  });
});

describe('the company in the night carriage', () => {
  it('costs one draw call, and none without the carriage', () => {
    const parent = new Object3D();
    const [night, sleepers] = [new NightCarriage(), new Sleepers(parent)];
    const drawn = (of: typeof state) => {
      night.sync(of, null, 0, 0, 1 / 60, NO_STAGING);
      sleepers.sync(of, [], night, { now: 0, passed: 0 }, 1 / 60);
      return parent.children.filter(({ visible }) => visible).length;
    };
    expect([drawn(without), drawn(state), drawn(without)]).toEqual([0, 1, 0]);
  });

  it('knows where its voices are, and leaves the others to the day train', () => {
    const [night, sleepers] = [new NightCarriage(), new Sleepers(new Object3D())];
    expect(sleepers.overHead('bear', night)).toBeNull();
    night.sync(state, null, 0, 0, 1 / 60, NO_STAGING);
    sleepers.sync(state, [], night, { now: 0, passed: 0 }, 1 / 60);
    const at = sleepers.overHead('bear', night)!;
    expect(Math.abs(at.x - night.place.x)).toBeLessThan(NIGHT.length / 2);
    expect(at.y).toBeLessThan(night.place.y);
    expect(sleepers.act('bear', 'delight')).toBe(true);
    expect(sleepers.act('topper', 'delight')).toBe(false);
    expect(sleepers.overHead('topper', night)).toBeNull();
  });
});
