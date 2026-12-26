import { describe, expect, it } from 'vitest';
import { BARE, createState } from '../sim/index.ts';
import type { SectionSeen, SimEvent } from '../sim/index.ts';
import { MOODS } from '../techart/moods.ts';
import type { Mood } from '../techart/moods.ts';
import { Feelings, storeysOf } from './feelings.ts';

const FRAME = 0.5;

/** A carriage that has been under way for a while, and time that runs on in half ticks. */
function journey(started = true) {
  const state = createState(1);
  if (started) state.strips[0]!.steps += 400;
  const feelings = new Feelings();
  let now = 1000;
  const go = (seconds: number, events: SimEvent[] = []) => {
    const seen = new Set<Mood>();
    for (let t = 0; t < seconds * 20; t += FRAME) {
      feelings.sync(state, t === 0 ? events : [], (now += FRAME));
      for (const { mood } of feelings.people) seen.add(mood);
    }
    return seen;
  };
  const moods = () => new Set(feelings.people.map(({ mood }) => mood));
  go(0.1);
  return { state, feelings, go, moods };
}

const section = (because: SectionSeen['because'], change: Partial<SectionSeen> = {}): SectionSeen => ({
  type: 'section-seen', strip: 'near', peg: 0, sight: 'scene-meadow', last: '', because, share: 1, paid: 5,
  sways: { trees: 0, houses: 0, sheep: 0 }, loose: null, firmShare: 1,
  cover: { grass: 1, hill: 0, trees: 0, houses: 0, sheep: 0, snow: 0 }, ...change,
});

describe('passengers', () => {
  it('wait as long as the train has never moved, then look out', () => {
    const { state, go, moods } = journey(false);
    expect(moods()).toEqual(new Set(['waiting']));
    state.strips[0]!.steps += 1;
    go(4);
    expect(moods()).toEqual(new Set(['looking']));
  });

  it('all clap at the first movement, not all at once, and go back to looking', () => {
    const { feelings, go, moods } = journey();
    go(0.6, [{ type: 'first-movement', paid: 1 }]);
    expect(moods()).toEqual(new Set(['looking', 'applause']));
    go(0.6);
    expect(moods()).toEqual(new Set(['applause']));
    expect(new Set(feelings.people.map(({ since }) => since)).size).toBeGreaterThan(5);
    go(MOODS.applause + 1);
    expect(moods()).toEqual(new Set(['looking']));
  });

  it('clap at the first movement of a train that has never moved', () => {
    const { state, go } = journey(false);
    state.strips[0]!.steps += 1;
    const moods = go(3, [{ type: 'first-movement', paid: 1 }]);
    expect(moods).toContain('applause');
    // Straight from waiting. A look out of the window in between would take the surprise out of it.
    expect(moods).not.toContain('looking');
  });

  it('beside the lever watch it while it is held, and a moment longer', () => {
    const { feelings, go } = journey();
    const watching = () => feelings.people.filter(({ mood }) => mood === 'watching').map(({ seat }) => seat);
    feelings.watch([5, 6]);
    go(3);
    expect(watching()).toEqual([5, 6]);
    feelings.watch([4, 5]);
    go(3);
    expect(watching()).toEqual([4, 5]);
    feelings.watch(null);
    go(0.3);
    expect(watching()).toEqual([4, 5]);
    go(2);
    expect(watching()).toEqual([]);
  });

  it('beside the lever finish clapping before they watch it', () => {
    const { feelings, go } = journey();
    go(1.5, [{ type: 'first-movement', paid: 1 }]);
    feelings.watch([4, 5]);
    expect(feelings.people[4]!.mood).toBe('applause');
    go(MOODS.applause);
    expect(feelings.people[4]!.mood).toBe('watching');
  });

  it('wake up for the arrival, keep still in the silence, and then wave from neighbour to neighbour', () => {
    const { state, feelings, go, moods } = journey();
    for (let i = 0; i < 24; i++) go(5, [section('repeat', { paid: 0 })]);
    expect(moods()).toContain('asleep');
    state.arrival = 'braking';
    go(6, [{ type: 'arrival', now: 'braking' }]);
    expect(moods()).toEqual(new Set(['looking']));
    state.arrival = 'letting-go';
    go(6, [{ type: 'arrival', now: 'letting-go' }]);
    expect(moods()).toEqual(new Set(['waiting']));
    state.arrival = 'arrived';
    expect(go(2.3, [{ type: 'arrival', now: 'arrived' }])).toEqual(new Set(['waiting']));
    go(0.3);
    expect(feelings.people.filter(({ mood }) => mood === 'wave').map(({ hat }) => hat)).toEqual(['sailor']);
    expect(go(9)).toContain('hat-up');
    expect(moods()).toEqual(new Set(['looking']));
  });

  it('put up with bare boards for a while, then get bored by them', () => {
    const { go, moods } = journey();
    const bare = () => section('fresh', { sight: BARE, paid: 0 });
    for (let i = 0; i < 6; i++) go(5, [bare()]);
    expect(moods()).toEqual(new Set(['looking']));
    for (let i = 0; i < 4; i++) go(5, [bare()]);
    expect(moods()).toContain('bored');
    go(5, [section('first')]);
    expect(moods()).not.toContain('bored');
  });

  it('are delighted by the first hill, even with no grass on it, and only by the first', () => {
    const { go } = journey();
    const flat = section('fresh', { sight: BARE, paid: 0 });
    const hill = section('fresh', { sight: BARE, paid: 0, cover: { ...flat.cover, grass: 0, hill: 1 } });
    expect(go(4, [flat])).not.toContain('delight');
    expect(go(4, [hill])).toContain('delight');
    expect(go(4, [hill])).not.toContain('delight');
  });

  it('clap at the splice from the child outwards, and lift their hats last', () => {
    const { feelings, go } = journey();
    const started = new Map<string, number>();
    const lifted = new Set<string>();
    for (let i = 0; i < 70; i++) {
      go(0.1, i === 0 ? [{ type: 'spliced' }] : []);
      for (const { hat, mood } of feelings.people) {
        if (mood === 'applause' && !started.has(hat)) started.set(hat, i);
        if (mood === 'hat-up') lifted.add(hat);
      }
    }
    expect([...started.keys()][0]).toBe('sailor');
    expect(started.get('turban')).toBeGreaterThan(started.get('cornette')!);
    expect(started.get('cap')).toBeGreaterThan(started.get('bowler')!);
    expect(started.size).toBe(10);
    expect(lifted).toEqual(new Set(['topper', 'wide-brim', 'bowler', 'feather', 'cap']));
  });

  it('lift their hats to something new, if the hat comes off', () => {
    const { feelings, go } = journey();
    const lifted = new Set<string>();
    for (let i = 0; i < 12; i++) {
      go(1.6, [section('first', { peg: i % 8 })]);
      for (const { hat, mood } of feelings.people) if (mood === 'hat-up') lifted.add(hat);
      go(5);
    }
    expect(lifted).toContain('topper');
    for (const tied of ['cornette', 'scarf', 'turban', 'bobble', 'sailor']) expect(lifted).not.toContain(tied);
  });

  it('get bored by the same view, then fall asleep, all but the farmer', () => {
    const { feelings, go, moods } = journey();
    for (let i = 0; i < 4; i++) go(3, [section('repeat')]);
    expect(moods()).toContain('bored');
    expect(moods()).not.toContain('asleep');
    go(60);
    expect(feelings.people.filter(({ mood }) => mood === 'asleep')).toHaveLength(9);
    expect(feelings.people.find(({ hat }) => hat === 'cap')?.mood).toBe('bored');
    // And something fresh wakes them.
    go(5, [section('fresh')]);
    expect(moods()).not.toContain('asleep');
  });

  it('are bored at once in a game that was left with a dull view', () => {
    const { state, feelings } = journey();
    state.strips = structuredClone(state.strips);
    state.strips[0]!.passed = ['scene-meadow', 'scene-meadow'];
    feelings.sync(state, [], 5000);
    expect(feelings.people.map(({ mood }) => mood)).toContain('bored');
  });

  it('take no notice of what falls out of their sight', () => {
    const { go } = journey();
    const fell = (onto: 'pit' | 'land'): SimEvent => ({ type: 'thing-fell', thing: 'sheep', cause: 'unset', strip: 'near', place: 3, onto, at: 0 });
    expect(go(2, [fell('land')])).not.toContain('startled');
    expect(go(2, [fell('pit')])).toContain('startled');
  });

  it('wave from the windows of a carriage that arrives, and not when a game is loaded', () => {
    const { state, feelings, go } = journey();
    state.levels.carriage = 1;
    expect(storeysOf(state)).toBe(2);
    expect(go(3)).toContain('wave');
    expect(feelings.people).toHaveLength(20);
    state.strips = structuredClone(state.strips);
    expect(go(3)).not.toContain('wave');
    state.levels.carriage = 4;
    go(1);
    expect(feelings.people).toHaveLength(30);
  });

  it('lean out of the windows from one picture to the next, about half of them waving, and sit down again', () => {
    const { state, feelings, go, moods } = journey();
    state.levels.carriage = 2;
    go(8);
    const look = (atWindows: boolean) => feelings.sync(state, [], 5000, { atWindows });
    look(true);
    expect(moods()).toEqual(new Set(['farewell', 'ahead']));
    for (const floor of [0, 1, 2]) {
      const waving = feelings.people.filter((person) => person.floor === floor && person.mood === 'farewell');
      expect(waving.length).toBeGreaterThanOrEqual(3);
      expect(waving.length).toBeLessThanOrEqual(6);
    }
    look(false);
    expect(moods()).toEqual(new Set(['looking']));
  });

  it('lift one hat at a time in each carriage while they lean out, and never the hand that waves', () => {
    const { state, feelings, go } = journey();
    state.levels.carriage = 2;
    go(8);
    const lifted = new Set<string>();
    for (let now = 5000; now < 5400; now += FRAME) {
      feelings.sync(state, [], now, { atWindows: true });
      const up = feelings.people.filter(({ mood }) => mood === 'hat-up');
      expect(new Set(up.map(({ floor }) => floor)).size).toBe(up.length);
      for (const { floor, hat, waves } of up) {
        expect(waves).toBe(false);
        lifted.add(`${floor} ${hat}`);
      }
    }
    for (const floor of ['0', '1', '2']) expect([...lifted].filter((who) => who.startsWith(floor)).length).toBeGreaterThan(0);
  });

  it('let the one who speaks act', () => {
    const { feelings, go } = journey();
    feelings.act('topper', 'cough');
    go(0.5);
    expect(feelings.people.find(({ hat }) => hat === 'topper')?.mood).toBe('cough');
  });

  it('sit with somebody else at every window', () => {
    const { state, feelings, go } = journey();
    state.levels.carriage = 2;
    go(1);
    for (const person of feelings.people) {
      const others = feelings.people.filter((p) => p !== person && Math.abs(p.seat - person.seat) <= 1 && Math.abs(p.floor - person.floor) <= 1);
      expect(others.map(({ hat }) => hat)).not.toContain(person.hat);
    }
  });

  it('hop all at once when their carriage lands, and nobody else does', () => {
    const { state, feelings, go } = journey();
    state.levels.carriage = 1;
    go(6);
    feelings.jolt(1);
    const hopping = feelings.people.filter(({ mood }) => mood === 'hop');
    expect(hopping.map(({ floor }) => floor)).toEqual(Array(10).fill(1));
    go(MOODS.hop + 1);
    expect(feelings.people.some(({ mood }) => mood === 'hop')).toBe(false);
  });
});
