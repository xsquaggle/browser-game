import { expect, test } from 'vitest';
import { SHEARS } from '../models/parts/shears-measures.ts';
import { stateWith } from '../sim/index.ts';
import { worksOf } from './works.ts';

test('counts one height between each two runs, so that every run has its own lamps', () => {
  const { levels, stage } = worksOf(stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }));
  // The stage, the run that hangs under it, the floor of the Undercroft and the run that hangs under that.
  expect(levels).toHaveLength(3);
  expect(levels[0]).toBeLessThan(stage.y);
  for (let i = 1; i < levels.length; i++) expect(levels[i - 1]! - levels[i]!).toBeGreaterThan(4);
});

test.each(['stage', 'undercroft', 'loop'] as const)('shows the case with the shears whole in the view of everything, in the chapter "%s"', (phase) => {
  const { view, stage } = worksOf(stateWith({ phase, sectionsPerMinute: 20, machines: [] }));
  const { x, half } = SHEARS.case;
  expect(stage.from + x - half).toBeGreaterThanOrEqual(view.min.x);
  expect(stage.from + x + half).toBeLessThanOrEqual(view.max.x);
});
