import { expect, it } from 'vitest';
import { stitchLands } from '../../techart/effects/splice.ts';
import * as crane from '../../techart/animations/crane.animation.ts';
import * as carriageCrane from '../../techart/animations/crane-carriages.animation.ts';
import * as nightCrane from '../../techart/animations/crane-night.animation.ts';
import * as frame from '../../techart/animations/return-frame.animation.ts';
import * as roll from '../../techart/animations/roll.animation.ts';
import * as shears from '../../techart/animations/shears.animation.ts';
import * as splicer from '../../techart/animations/splicer.animation.ts';
import * as wall from '../../techart/animations/undercroft-wall.animation.ts';
import { LAND_TOP } from '../measures.ts';
import { LOW } from '../return-frame.model.ts';
import { CARRIAGE_CRANE, CRANE, TURNING_CRANE } from './crane-measures.ts';
import { HAMMER_SET, ROLL, TRIP_DROP, rollRadius } from './roll-measures.ts';
import { SHEARS } from './shears-measures.ts';
import { SHED } from './shed-measures.ts';
import { SPLICER } from './splicer-measures.ts';

// Animations cannot import models, so they repeat a few sizes. These keep the two the same.

it('moves the crane by the sizes it was built with', () => {
  expect([crane.ARM, crane.EYE, crane.LIFT]).toEqual([CRANE.arm, CRANE.eye, CRANE.lift]);
  expect(crane.raised(0)).toBe(CRANE.lift);
  expect(crane.raised(1)).toBe(0);
});

it('thins the roll to the radius that its scale shows', () => {
  for (const left of [0, 0.25, 0.5, 1]) expect(roll.radius(left)).toBeCloseTo(rollRadius(left), 9);
  expect([roll.FULL, roll.CORE, roll.HAMMER_SET, roll.TRIP_DROP]).toEqual([ROLL.full, ROLL.core, HAMMER_SET, TRIP_DROP]);
});

it('sinks the yard through the cellar floor', () => {
  expect(SHED.ground - wall.DROP).toBeLessThan(SHED.cellar);
  expect(wall.sunk(0)).toBe(0);
  expect(wall.sunk(1)).toBe(1);
  for (let i = 1; i <= 50; i++) expect(wall.sunk(i / 50)).toBeGreaterThanOrEqual(wall.sunk((i - 1) / 50));
});

it('leaves the return frame on the floor until it is raised', () => {
  expect(frame.LOW).toBe(LOW);
});

it('brings the needle down on every stitch', () => {
  expect([splicer.WHEEL, splicer.PIN]).toEqual([SPLICER.wheel, SPLICER.hand.pin]);
  for (let i = 0; i < splicer.STITCHES; i++) expect(splicer.FIRST_STITCH + i * splicer.EVERY).toBeCloseTo(stitchLands(i), 9);
  expect(splicer.behind(1)).toBe(0);
  // The roll is out of the way before the splicer moves.
  expect(splicer.rollSunk(splicer.WAITS)).toBe(0);
});

it('holds the carriages where their rings are', () => {
  expect(carriageCrane.FROM).toBeCloseTo(CARRIAGE_CRANE.rings.y + CARRIAGE_CRANE.above, 9);
  expect(carriageCrane.DOWN).toBeCloseTo(CARRIAGE_CRANE.down, 9);
  expect(carriageCrane.CHAIN).toEqual({ aside: CARRIAGE_CRANE.rings.x, below: CARRIAGE_CRANE.above });
  expect([nightCrane.TOP, nightCrane.DOWN, nightCrane.HOOK]).toEqual([TURNING_CRANE.top, TURNING_CRANE.down, TURNING_CRANE.arm]);
});

it('brings the shears from their case to the edge of the stage', () => {
  expect([shears.FROM, shears.TO, shears.PIVOT, shears.RAIL]).toEqual([SHEARS.case.x, SHEARS.cut, SHEARS.pivot, SHEARS.rail]);
  expect(shears.RISE).toBe(SHEARS.case.rise);
  // The boards at its foot reach 0.65 m lower than the case itself.
  expect(SHEARS.case.foot + SHEARS.case.rise - 0.65).toBeGreaterThan(LAND_TOP);
});
