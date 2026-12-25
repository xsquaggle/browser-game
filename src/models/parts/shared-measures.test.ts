import { expect, it } from 'vitest';
import * as crane from '../../techart/animations/crane.animation.ts';
import * as roll from '../../techart/animations/roll.animation.ts';
import * as wall from '../../techart/animations/undercroft-wall.animation.ts';
import { CRANE } from './crane-measures.ts';
import { ROLL, rollRadius } from './roll-measures.ts';
import { SHED } from './shed-measures.ts';

// Animations cannot import models, so they repeat a few sizes. These keep the two the same.

it('moves the crane by the sizes it was built with', () => {
  expect([crane.ARM, crane.EYE, crane.LIFT]).toEqual([CRANE.arm, CRANE.eye, CRANE.lift]);
  expect(crane.raised(0)).toBe(CRANE.lift);
  expect(crane.raised(1)).toBe(0);
});

it('thins the roll to the radius that its scale shows', () => {
  for (const left of [0, 0.25, 0.5, 1]) expect(roll.radius(left)).toBeCloseTo(rollRadius(left), 9);
  expect([roll.FULL, roll.CORE]).toEqual([ROLL.full, ROLL.core]);
});

it('sinks the yard through the cellar floor', () => {
  expect(SHED.ground - wall.DROP).toBeLessThan(SHED.cellar);
  expect(wall.sunk(0)).toBe(0);
  expect(wall.sunk(1)).toBe(1);
  for (let i = 1; i <= 50; i++) expect(wall.sunk(i / 50)).toBeGreaterThanOrEqual(wall.sunk((i - 1) / 50));
});
