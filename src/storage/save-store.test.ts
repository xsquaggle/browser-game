import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STATE_VERSION, Simulation, hashState, stateWith, writeSave } from '../sim/index.ts';
import type { SimState } from '../sim/index.ts';
import { KEYS, SaveStore } from './save-store.ts';
import type { KeyValueStore } from './save-store.ts';

class FakeStorage implements KeyValueStore {
  readonly values = new Map<string, string>();
  room = Infinity;
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (value.length > this.room) throw new Error('QuotaExceededError');
    this.values.set(key, value);
  }
}

let storage: FakeStorage;
let now: number;
let tabs: number;
beforeEach(() => {
  storage = new FakeStorage();
  now = 1_000_000;
  tabs = 0;
});

const open = () => {
  const store = new SaveStore(storage, () => now, `tab ${++tabs}`);
  return { store, opening: store.open() };
};

function played(ticks: number): SimState {
  const machines = [{ kind: 'crimper', run: 'stage', bay: 1 }];
  const sim = new Simulation(stateWith({ phase: 'stage', sectionsPerMinute: 20, machines }));
  sim.fastForward(ticks);
  return structuredClone(sim.state) as SimState;
}

describe('SaveStore', () => {
  it('starts new in an empty browser', () => {
    expect(open().opening).toEqual({ kind: 'new' });
  });

  it('picks up exactly where it left off and says how long that was', () => {
    const state = played(500);
    expect(open().store.write(state)).toBe(true);
    now += 90_500;
    const { opening } = open();
    if (opening.kind !== 'continue') throw new Error(opening.kind);
    expect(hashState(opening.state)).toBe(hashState(state));
    expect(opening.awaySeconds).toBe(90);
  });

  it('counts no time away when the clock was set back', () => {
    open().store.write(played(1));
    now -= 60_000;
    expect(open().opening).toMatchObject({ kind: 'continue', awaySeconds: 0 });
  });

  it('falls back to the save before when the latest is damaged, and keeps the damaged one', () => {
    const { store } = open();
    store.write(played(100));
    store.write(played(200));
    const damaged = storage.values.get(KEYS.current)!.slice(0, 400);
    storage.values.set(KEYS.current, damaged);
    const { store: next, opening } = open();
    expect(opening).toMatchObject({ kind: 'continue', state: { tick: 100 } });
    expect(storage.values.get(KEYS.aside)).toBe(damaged);
    // The next write must not copy the damaged save over the good one.
    next.write(played(300));
    expect(storage.values.get(KEYS.previous)).toContain('"tick":100,');
  });

  it.each([
    ['damaged', () => '1000\n{"nonsense"'],
    ['damaged', () => 'no time on the first line'],
    ['too-new', () => `1000\n${writeSave(played(1)).replace(`"version":${STATE_VERSION}`, `"version":${STATE_VERSION + 1}`)}`],
    ['too-old', () => `1000\n${writeSave(played(1)).replace(`"version":${STATE_VERSION}`, '"version":0')}`],
  ])('refuses a %s save and leaves it alone until the player starts fresh', (reason, make) => {
    const bad = make();
    storage.values.set(KEYS.current, bad);
    const { store, opening } = open();
    expect(opening).toEqual({ kind: 'refused', reason });
    expect(store.status).toBe('waiting');
    expect(store.write(played(5))).toBe(false);
    expect(storage.values.get(KEYS.current)).toBe(bad);

    store.startFresh();
    expect(store.write(played(5))).toBe(true);
    expect(storage.values.get(KEYS.aside)).toBe(bad);
    expect(open().opening).toMatchObject({ kind: 'continue', state: { tick: 5 } });
  });

  it('never writes a state that could not be read back', () => {
    const { store } = open();
    store.write(played(100));
    const broken = played(200);
    broken.strips[0]!.phase = Number.NaN;
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(store.write(broken)).toBe(false);
    expect(complaint).toHaveBeenCalledOnce();
    expect(store.status).toBe('failing');
    expect(open().opening).toMatchObject({ kind: 'continue', state: { tick: 100 } });
  });

  it('keeps the last save when the storage is full, and recovers', () => {
    const { store } = open();
    store.write(played(100));
    storage.room = 10;
    expect(store.write(played(200))).toBe(false);
    expect(store.status).toBe('failing');
    storage.room = Infinity;
    expect(store.write(played(300))).toBe(true);
    expect(store.status).toBe('on');
  });

  it('lets only the newest tab write', () => {
    const first = open().store;
    first.write(played(100));
    const second = open().store;
    second.write(played(200));
    expect(first.write(played(999))).toBe(false);
    expect(first.status).toBe('other-tab');
    expect(second.status).toBe('on');
    expect(open().opening).toMatchObject({ kind: 'continue', state: { tick: 200 } });
  });

  it('stays out of the way of another tab even while its own writes fail', () => {
    const first = open().store;
    storage.room = 50;
    first.write(played(100));
    expect(first.status).toBe('failing');
    storage.room = Infinity;
    open().store.write(played(200));
    expect(first.write(played(999))).toBe(false);
  });

  it('plays without saving where storage is missing or throws', () => {
    expect(new SaveStore(null, () => now, 'tab').open()).toEqual({ kind: 'new' });
    const throws = () => {
      throw new Error('SecurityError');
    };
    const store = new SaveStore({ getItem: throws, setItem: throws }, () => now, 'tab');
    expect(store.open()).toEqual({ kind: 'new' });
    expect(store.write(played(1))).toBe(false);
    expect(store.status).toBe('unavailable');
  });
});
