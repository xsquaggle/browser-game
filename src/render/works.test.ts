import { expect, test } from 'vitest';
import { stateWith } from '../sim/index.ts';
import { worksOf } from './works.ts';

test('counts one height between each two runs, so that every run has its own lamps', () => {
  const { levels, stage } = worksOf(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }));
  // The stage, the run that hangs under it, the floor of the Undercroft and the run that hangs under that.
  expect(levels).toHaveLength(3);
  expect(levels[0]).toBeLessThan(stage.y);
  for (let i = 1; i < levels.length; i++) expect(levels[i - 1]! - levels[i]!).toBeGreaterThan(4);
});
