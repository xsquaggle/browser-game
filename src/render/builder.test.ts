import { describe, expect, it } from 'vitest';
import { stateWith } from '../sim/index.ts';
import type { Command } from '../sim/index.ts';
import { baysOf } from './bays.ts';
import type { Bay } from './bays.ts';
import { Builder } from './builder.ts';

const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
const bays = state.strips.flatMap((strip) => baysOf(strip));
const where = ({ matrix: { elements } }: Bay) => ({ x: elements[12]!, y: elements[13]!, z: elements[14]! });

/** A builder with a machine in hand, and rules that refuse some bays. */
function holding(refuses: (command: Command & { type: 'place' }) => boolean = () => false): Builder {
  const answer = (command: Command) =>
    command.type === 'place' && refuses(command) ? ({ ok: false, reason: 'taken' } as const) : ({ ok: true } as const);
  const builder = new Builder({ dispatch: answer, check: answer });
  builder.choose(Builder.kinds()[0]!);
  return builder;
}

describe('carrying a machine with the arrow keys', () => {
  it('begins at the top left', () => {
    const { x, y } = where(holding().step(state, 1, 0)!);
    expect(y).toBe(Math.max(...bays.map((bay) => where(bay).y)));
    expect(x).toBe(Math.min(...bays.filter((bay) => where(bay).y === y).map((bay) => where(bay).x)));
  });

  it('goes right through a run bay by bay, past those that refuse it, and stops at the end', () => {
    const builder = holding(({ bay }) => bay === 2);
    const visited: number[] = [];
    for (let bay = builder.step(state, 1, 0); bay; bay = builder.step(state, 1, 0)) visited.push(where(bay).x);
    expect(visited).toEqual([...visited].sort((a, b) => a - b));
    const [first] = visited;
    const run = bays.filter((bay) => bay.strip === state.strips[0]!.id && bay.run === 'stage');
    expect(visited.length).toBe(run.length - 1);
    expect(first).toBe(Math.min(...run.map((bay) => where(bay).x)));
  });

  it('goes down and up through the runs and keeps to its place along them', () => {
    const builder = holding();
    builder.step(state, 1, 0);
    const start = builder.step(state, 1, 0)!;
    const heights = [where(start).y];
    for (let bay = builder.step(state, 0, -1); bay; bay = builder.step(state, 0, -1)) {
      expect(Math.abs(where(bay).x - where(start).x)).toBeLessThan(2.1);
      heights.push(where(bay).y);
    }
    expect(new Set(heights).size).toBeGreaterThan(1);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    while (builder.step(state, 0, 1));
    expect(builder.preview!.bay.run).toBe(start.run);
  });

  it('goes nowhere without a machine in hand, or with no bay to go to', () => {
    const builder = holding(() => true);
    expect(builder.step(state, 1, 0)).toBeNull();
    builder.cancel();
    expect(builder.step(state, 1, 0)).toBeNull();
  });
});
