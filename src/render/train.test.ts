import { Euler, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { idleInput } from './motion.ts';
import { getAnimation } from '../techart/animation.ts';
import type { PartPose } from '../techart/animation.ts';
import { CLACK_CELLS, CLACK_TURN, clackLift } from '../techart/clack.ts';
import { DRIVE, HAMMER, ROLLER } from '../techart/drive.ts';

function poseOf(model: string, part: string, travel: number, amount = 0): PartPose {
  const pose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3(1, 1, 1) };
  getAnimation(model)[part]!(pose, { ...idleInput(), travel, amount });
  return pose;
}

const CELL = 0.5;

describe('the locomotive', () => {
  it('keeps its rods in one piece at every angle', () => {
    for (let travel = 0; travel < 16; travel += 0.31) {
      const rod = poseOf('locomotive', 'connecting', travel);
      const piston = poseOf('locomotive', 'pistons', travel);
      // The far end of the rod, seen from the axle, and the block that it pushes.
      const end = new Vector3(-DRIVE.connecting, 0, 0).applyEuler(rod.rotation).add(rod.position);
      expect(end.x).toBeCloseTo(piston.position.x - DRIVE.connecting, 6);
      expect(end.y).toBeCloseTo(0, 6);
      expect(rod.position.length()).toBeCloseTo(DRIVE.throw, 6);
    }
  });

  it('rolls on its rollers without slipping, and they carry the belt to the right', () => {
    const wheel = poseOf('locomotive', 'driver-1', 1).rotation.z;
    const roller = poseOf('roller-bed', 'roller-1', 1).rotation.z;
    expect(wheel * DRIVE.radius).toBeCloseTo(CELL, 6);
    expect(roller * ROLLER.radius).toBeCloseTo(-CELL, 6);
  });

  it('turns its small wheels only when it really travels', () => {
    expect(poseOf('locomotive', 'rear', 3).rotation.z).toBeCloseTo(0, 6);
    expect(poseOf('carriage-truck', 'axle-1', 3).rotation.z).toBeCloseTo(0, 6);
    expect(poseOf('locomotive', 'rear', 1, 1).rotation.z).toBeGreaterThan(1);
    expect(poseOf('carriage-truck', 'axle-1', 1, 1).rotation.z).toBeGreaterThan(1);
  });
});

describe('the clack wheel', () => {
  it('drops its hammer at the cells where the knock is heard, and at no other', () => {
    const landings: number[] = [];
    const step = 1 / 64;
    for (let cell = step; cell <= CLACK_TURN; cell += step) {
      if (clackLift(cell - step) > 0 && clackLift(cell) === 0) landings.push(cell % CLACK_TURN);
    }
    expect(landings.sort((a, b) => a - b)).toEqual([...CLACK_CELLS]);
  });

  it('lifts the hammer as far as the cams reach', () => {
    const highest = Math.max(...Array.from({ length: 800 }, (_, i) => poseOf('clack-wheel', 'hammer', i / 100).rotation.z));
    expect(Math.sin(highest) * HAMMER.tail).toBeCloseTo(HAMMER.lift, 2);
  });
});
