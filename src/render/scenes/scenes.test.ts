import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, stateWith } from '../../sim/index.ts';
import type { SimState } from '../../sim/index.ts';
import { CameraDirector } from '../camera/director.ts';
import { NO_STAGING } from '../staging.ts';
import { worksOf } from '../works.ts';
import { Scenes } from './scenes.ts';
import type { Scene } from './scenes.ts';

const BEGINS = 100;
const LASTS = 10;

function setUp() {
  const seen: (number | 'left')[] = [];
  const scene: Scene = {
    cues: [{ at: 0, name: 'first' }, { at: 2, name: 'second' }, { at: 4, name: 'third' }],
    time: ({ now }) => (now < BEGINS || now > BEGINS + LASTS * TICKS_PER_SECOND ? null : (now - BEGINS) / TICKS_PER_SECOND),
    draw: (_frame, t) => {
      seen.push(t);
      return { outside: true };
    },
    leave: () => void seen.push('left'),
    rolling: (_frame, t) => (t < 1 ? null : { on: 'rails', metres: t }),
    outdoors: () => 1,
  };
  const scenes = new Scenes(new Group(), new CameraDirector(new PerspectiveCamera()), [scene]);
  const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }) as SimState;
  const at = (tick: number) => {
    state.tick = tick;
    return scenes.update(state, worksOf(state), 1, 16 / 9);
  };
  return { scenes, seen, at };
}

describe('scenes', () => {
  it('plays from the state alone, and changes nothing before and after', () => {
    const { scenes, seen, at } = setUp();
    expect(at(BEGINS - 1)).toBe(NO_STAGING);
    expect(scenes.sound).toEqual({});
    expect(at(BEGINS + 40)).toEqual({ outside: true });
    expect(scenes.sound).toEqual({ outdoors: 1, rolling: { on: 'rails', metres: 2 } });
    expect(at(BEGINS + 1000)).toBe(NO_STAGING);
    at(BEGINS + 1001);
    expect(seen).toEqual([2, 'left']);
  });

  it('hands out every sound once, also one that belongs to the first moment', () => {
    const { scenes, at } = setUp();
    const heard: string[] = [];
    for (let tick = BEGINS - 5; tick < BEGINS + 100; tick++) {
      at(tick);
      heard.push(...scenes.takeCues());
    }
    expect(heard).toEqual(['first', 'second', 'third']);
  });

  it('makes no sound for what was missed in a hidden tab or before a game was opened', () => {
    const { scenes, at } = setUp();
    at(BEGINS + 50);
    expect(scenes.takeCues()).toEqual([]);
    at(BEGINS + 100);
    expect(scenes.takeCues()).toEqual([]);
  });
});
