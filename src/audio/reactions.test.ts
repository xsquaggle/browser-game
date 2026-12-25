import { beforeEach, describe, expect, it } from 'vitest';
import { tuning } from '../content/tuning.ts';
import { MAIN, MOUNTAINS, createState, mainStrip, rollShare } from '../sim/index.ts';
import type { SectionSeen, SimEvent, SimState, ThingFell } from '../sim/index.ts';
import { cues } from './catalogue.ts';
import { Reactions } from './reactions.ts';
import type { CueChange } from './reactions.ts';

const cover = { grass: 1, hill: 0, trees: 0, houses: 0, sheep: 0, snow: 0 };
const seen = (change: Partial<SectionSeen>): SectionSeen => ({
  type: 'section-seen', strip: MAIN, peg: 0, sight: 'meadow', cover, because: 'fresh', share: 1, paid: 10, ...change,
});
const fell = (change: Partial<ThingFell>): ThingFell => ({
  type: 'thing-fell', thing: 'tree', cause: 'unset', strip: MAIN, place: 100, onto: 'pit', at: 0, ...change,
});

describe('reactions', () => {
  let state: SimState;
  let played: { name: string; change: CueChange }[];
  let reactions: Reactions;
  const names = () => played.map(({ name }) => name);
  const hear = (now: number, ...events: SimEvent[]) => {
    played = [];
    reactions.hear(events, state, now);
    return names();
  };

  beforeEach(() => {
    state = createState();
    reactions = new Reactions({
      playCue: (name, change = {}) => {
        expect(cues.has(name), `the cue ${name}`).toBe(true);
        played.push({ name, change });
      },
      panOf: () => 0.5,
    });
  });

  it('answers events that always mean the same', () => {
    expect(hear(0, { type: 'first-movement', paid: 4 })).toEqual(['jolt']);
    expect(hear(1, { type: 'unlocked', id: 'undercroft' })).toEqual(['undercroft']);
    expect(hear(2, { type: 'unlocked', id: 'planter' }, { type: 'upgraded', id: 'shafts', level: 1 })).toEqual(['unlock', 'buy']);
    expect(hear(3, { type: 'unlocked', id: 'splice' }, { type: 'spliced' })).toEqual(['splice']);
  });

  it('bolts a part on, and takes it off again', () => {
    const fitted = (id: string | null): SimEvent => ({ type: 'fitted', machineId: 1, kind: 'planter', id });
    expect(hear(0, fitted('feeler'))).toEqual(['fit']);
    expect(hear(1, { type: 'feeler-set', machineId: 1, kind: 'planter', feels: 'hill' })).toEqual(['plate']);
    // One part in place of another is a single event.
    expect(hear(2, fitted('mallet'))).toEqual(['fit']);
    expect(hear(3, fitted(null))).toEqual(['unfit']);
  });

  it('lets every boiler bring a pipe that speaks higher than the last', () => {
    const steps = [1, 2, 3, 4, 5].map((level) => {
      expect(hear(level, { type: 'upgraded', id: 'boiler', level })).toEqual(['pipe', 'buy']);
      return played[0]!.change.steps!;
    });
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
    expect(new Set(steps).size).toBe(5);
  });

  it('changes gear in two clunks, two cells apart, also for several runs at once', () => {
    mainStrip(state).steps = 24;
    const changed = (run: 'stage' | 'floor', fast: boolean): SimEvent => ({ type: 'shaft-changed', run, fast });
    expect(hear(0, changed('stage', true), changed('floor', true))).toEqual(['gear-out', 'gear-in']);
    expect(played.map(({ change }) => change.cell)).toEqual([24, 26]);
    const fast = played[1]!.change.rate!;
    hear(5, changed('stage', false));
    expect(played[1]!.change.rate).toBeLessThan(fast);
  });

  it('makes one sound of two machines that change places', () => {
    const moved = (machineId: number): SimEvent => ({ type: 'machine-moved', machineId, kind: 'crimper' });
    expect(hear(0, moved(1), moved(2))).toEqual(['place']);
  });

  it('drops more coins for a better fare than usual', () => {
    for (let i = 0; i < 20; i++) expect(hear(i, seen({}))).toEqual(['fare']);
    expect(hear(30, seen({ paid: 50 }))).toEqual(['fare', 'fare', 'fare']);
  });

  it('lets passengers be bored, but not at every section', () => {
    const sighs = Array.from({ length: 60 }, (_, i) => hear(i, seen({ because: 'repeat' }))).flat().filter((name) => name === 'yawn');
    expect(sighs.length).toBeGreaterThan(1);
    expect(sighs.length).toBeLessThan(6);
  });

  it('is delighted each time the station has grown', () => {
    const station = seen({ sight: 'station', because: 'fresh' });
    expect(hear(0, station)).toEqual(['fare']);
    expect(hear(1, { type: 'station-part-built', parts: 2 }, station)).toContain('delight');
    expect(hear(40, station)).toEqual(['fare']);
  });

  it('says nothing about the arrival but the cut, and nobody sighs on the way in', () => {
    state.arrival = 'braking';
    expect(hear(0, { type: 'arrival', now: 'braking' }, seen({ because: 'repeat' }))).toEqual(['fare']);
    expect(hear(20, { type: 'arrival', now: 'arrived' })).toEqual([]);
    expect(hear(30, { type: 'arrival', now: 'cut' })).toEqual(['cut']);
  });

  it('does not measure the fares of a new run against those of the last', () => {
    hear(0, seen({ paid: 5000 }));
    hear(1, { type: 'run-began', run: 2 }, seen({ paid: 2 }));
    expect(played[0]?.change.gain).toBe(1);
  });

  it('does not let anyone sigh right after a new sight', () => {
    expect(hear(0, seen({ because: 'first' }))).toContain('delight');
    expect(hear(5, seen({ because: 'repeat' }))).toEqual(['fare']);
    expect(hear(30, seen({ because: 'repeat' }))).toContain('yawn');
  });

  it('is always delighted by something new, also in the mountains, which pay nothing', () => {
    expect(hear(0, seen({ because: 'repeat' }))).toContain('yawn');
    expect(hear(1, seen({ because: 'first', sight: 'wood', strip: MOUNTAINS, paid: 0 }))).toEqual(['delight']);
    expect(hear(2, seen({ because: 'seen-last-lap', strip: MOUNTAINS, paid: 0 }))).toEqual([]);
  });

  it('hears a heap as one fall, louder than a single tree, from where it came down', () => {
    hear(0, fell({}));
    const [single] = played;
    expect(hear(20, ...Array.from({ length: 5 }, () => fell({})))).toEqual(['fall']);
    expect(played[0]!.change.gain).toBeGreaterThan(single!.change.gain!);
    expect(played[0]!.change.pan).toBe(0.5);
    expect(hear(40, fell({ thing: 'sheep', onto: 'net' }), fell({ thing: 'sheep' }))).toEqual(['fall', 'fall', 'bleat']);
  });

  it('gets used to things that fall all the time', () => {
    const heard = Array.from({ length: 600 }, (_, i) => hear(i / 20, fell({ thing: 'sheep' }))).flat();
    const count = (name: string) => heard.filter((other) => other === name).length;
    expect(count('fall')).toBe(1);
    expect(count('drop')).toBeGreaterThan(20);
    expect(count('drop')).toBeLessThan(45);
    expect(count('bleat')).toBeLessThanOrEqual(3);
  });

  it('rings once when the roll runs low, and without end when it is nearly over', () => {
    const main = mainStrip(state);
    const full = main.roll / rollShare(state);
    const [low, last] = tuning.belt.rollWarningShares;
    main.moved = 0.1;
    main.roll = Math.floor(full * low);
    expect(hear(0, { type: 'roll-low', warning: 1 })).toEqual(['warning']);
    expect(hear(10)).toEqual([]);
    main.roll = Math.floor(full * last);
    expect(hear(20, { type: 'roll-low', warning: 2 })).toEqual(['warning']);
    const rung = Array.from({ length: 200 }, (_, i) => hear(20 + i / 10)).flat();
    expect(rung.length).toBeGreaterThanOrEqual(4);
    expect(new Set(rung)).toEqual(new Set(['alarm']));
    main.joined = true;
    expect(hear(50)).toEqual([]);
  });
});
