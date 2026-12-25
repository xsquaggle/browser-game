import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createState, stateWith } from '../../sim/index.ts';
import { worksOf } from '../works.ts';
import type { Box } from '../works.ts';
import { CarriageCamera, insideCarriage } from './carriage-camera.ts';
import { FreeCamera } from './free-camera.ts';
import { clearDepth } from './keep-clear.ts';
import { applyPose, createPose } from './pose.ts';
import type { CameraPose } from './pose.ts';
import { WINDOW_REACH, throughKeys, throughWindow } from './shots.ts';
import type { Shot } from './shots.ts';

const works = worksOf(createState(1));
const openWorks = worksOf(stateWith({ phase: 'undercroft', sectionsPerMinute: 20, machines: [] }));
const ASPECT = 16 / 9;

function film(shot: Shot, frames = 240): CameraPose[] {
  return Array.from({ length: frames + 1 }, (_, i) => {
    const pose = createPose();
    shot.frame(pose, (shot.seconds * i) / frames);
    return pose;
  });
}

/** The longest step between two frames, and the longest change from one step to the next. */
function roughness(poses: readonly CameraPose[]): { step: number; jolt: number } {
  const steps = poses.slice(1).map((pose, i) => new Vector3().subVectors(pose.eye, poses[i]!.eye));
  const jolts = steps.slice(1).map((step, i) => step.distanceTo(steps[i]!));
  return { step: Math.max(...steps.map((step) => step.length())), jolt: Math.max(...jolts) };
}

describe('a move through keys', () => {
  const shot = throughKeys([
    { at: 0, eye: [0, 0, 10], target: [0, 0, 0], fov: 60 },
    { at: 1, eye: [5, 0, 10], target: [5, 0, 0] },
    { at: 3, eye: [5, 8, 20], target: [0, 0, 0], fov: 30 },
  ]);
  const poses = film(shot);

  it('is at each key at its time', () => {
    expect(poses[0]!.eye.toArray()).toEqual([0, 0, 10]);
    expect(poses[80]!.eye.distanceTo(new Vector3(5, 0, 10))).toBeLessThan(1e-9);
    expect(poses[240]!.eye.distanceTo(new Vector3(5, 8, 20))).toBeLessThan(1e-9);
    expect(poses[240]!.fov).toBeCloseTo(30);
  });

  it('starts and ends at rest and never jolts', () => {
    expect(poses[1]!.eye.distanceTo(poses[0]!.eye)).toBeLessThan(0.003);
    expect(poses[240]!.eye.distanceTo(poses[239]!.eye)).toBeLessThan(0.003);
    expect(roughness(poses).jolt).toBeLessThan(0.01);
  });

  it('refuses keys that are out of order', () => {
    expect(() => throughKeys([{ at: 1, eye: [0, 0, 1], target: [0, 0, 0] }, { at: 1, eye: [0, 0, 2], target: [0, 0, 0] }])).toThrow('order');
  });
});

describe('the way through the window', () => {
  const carriage = new CarriageCamera();
  carriage.sit();
  carriage.update(works, 0);
  const seat = carriage.pose;

  const free = new FreeCamera();
  free.fit(works, ASPECT);
  free.update(0);
  const places: [string, CameraPose][] = [
    ['the whole shed', free.pose],
    ['far left and low', createPose([works.bounds.min.x, 3, 25], [works.bounds.min.x + 5, 5, 0])],
    ['close above the train', createPose([seat.eye.x + 6, seat.eye.y + 9, 18], [seat.eye.x + 6, seat.eye.y, 0])],
  ];

  it.each(places)('to %s goes through the hole and clear of everything', (_, outside) => {
    const poses = film(throughWindow(works, seat, outside, 7, true));
    expect(poses[0]!.eye.distanceTo(seat.eye)).toBeLessThan(1e-6);
    expect(poses.at(-1)!.eye.distanceTo(outside.eye)).toBeLessThan(1e-6);
    const wall = works.carriage.max.z;
    for (const { eye } of poses) {
      if (eye.z < wall + 0.5) {
        expect(Math.abs(eye.x - seat.eye.x)).toBeLessThan(WINDOW_REACH.x);
        expect(Math.abs(eye.y - seat.eye.y)).toBeLessThan(WINDOW_REACH.y);
      } else if (eye.z > wall + 3) {
        expect(eye.z).toBeGreaterThanOrEqual(clearDepth(works, eye.x, eye.y) - 1e-6);
      }
    }
    const { step, jolt } = roughness(poses);
    expect(step).toBeLessThan(1.5);
    expect(jolt).toBeLessThan(0.1);
  });

  it('is the same way back', () => {
    const out = film(throughWindow(works, seat, free.pose, 3, true));
    const back = film(throughWindow(works, seat, free.pose, 3, false)).reverse();
    for (const [i, { eye }] of out.entries()) expect(eye.distanceTo(back[i]!.eye)).toBeLessThan(1e-6);
  });

  it('fades the sound of the carriage away', () => {
    const inside = film(throughWindow(works, seat, free.pose, 7, true)).map(({ eye }) => insideCarriage(works, eye));
    expect(inside[0]).toBe(1);
    expect(inside.at(-1)).toBe(0);
    for (const [i, value] of inside.entries()) expect(value).toBeLessThanOrEqual(inside[i - 1] ?? 1);
  });
});

describe('the free camera', () => {
  const settle = (camera: FreeCamera, seconds = 3) => {
    for (let i = 0; i < seconds * 60; i++) camera.update(1 / 60);
  };
  const create = () => {
    const camera = new FreeCamera();
    camera.fit(works, ASPECT);
    settle(camera, 0.1);
    return camera;
  };

  it('stays clear of the works and looking at them, whatever is done to it', () => {
    const camera = create();
    let seed = 7;
    const random = (from: number, to: number) => from + ((seed = (seed * 48271) % 2147483647) / 2147483647) * (to - from);
    const { strips } = works;
    for (let i = 0; i < 4000; i++) {
      const what = random(0, 5);
      if (what < 1) camera.drag(random(-900, 900), random(-900, 900), 720);
      else if (what < 2) camera.orbit(random(-90, 90), random(-60, 60));
      else if (what < 3) camera.zoom(random(0.2, 2), { x: random(-60, 60), y: random(-20, 40) });
      else if (what < 4) camera.release(random(-4000, 4000), random(-4000, 4000), 720);
      else camera.lookAt({ x: random(-90, 90), y: random(-50, 50) });
      camera.update(random(0, 0.1));
      const { eye, target } = camera.pose;
      expect(eye.z).toBeGreaterThanOrEqual(clearDepth(works, eye.x, eye.y) - 1e-6);
      expect(target.x).toBeGreaterThanOrEqual(strips.min.x - 1e-6);
      expect(target.x).toBeLessThanOrEqual(strips.max.x + 1e-6);
      expect(target.y).toBeGreaterThanOrEqual(strips.min.y - 1e-6);
      // Over the train it may look up at the highest carriage.
      expect(target.y).toBeLessThanOrEqual(Math.max(strips.max.y, works.roof) + 1e-6);
    }
  });

  /** The edges of a part of the works on screen, as shares of the frame from its sides. */
  const framed = (camera: FreeCamera, { min, max }: Pick<Box, 'min' | 'max'>, aspect = ASPECT) => {
    const lens = new PerspectiveCamera();
    applyPose(lens, camera.pose, aspect);
    const corners = [min.x, max.x].flatMap((x) => [min.y, max.y].map((y) => new Vector3(x, y, 0).project(lens)));
    const across = corners.map(({ x }) => (x + 1) / 2);
    const down = corners.map(({ y }) => (1 - y) / 2);
    return { left: Math.min(...across), right: 1 - Math.max(...across), top: Math.min(...down), bottom: 1 - Math.max(...down) };
  };

  it('fits the works into what the margins leave, and glides there', () => {
    const camera = create();
    camera.fit(openWorks, ASPECT);
    settle(camera, 10);
    const covered = { top: 0.1, right: 0.05, bottom: 0.3, left: 0.2 };
    const before = camera.pose.eye.clone();
    camera.setMargins(covered);
    camera.update(1 / 60);
    expect(camera.pose.eye.distanceTo(before)).toBeLessThan(2);
    settle(camera);
    const free = framed(camera, openWorks.bounds);
    for (const side of ['top', 'right', 'bottom', 'left'] as const) expect(free[side], side).toBeGreaterThan(covered[side]);
    camera.setMargins({ top: 0, right: 0, bottom: 0, left: 0 });
    settle(camera);
    expect(camera.pose.eye.distanceTo(before)).toBeLessThan(0.1);
  });

  it('shows the whole roll and the train until the Undercroft opens, in any window', () => {
    for (const aspect of [4 / 3, 16 / 10, ASPECT, 21 / 9]) {
      const camera = new FreeCamera();
      camera.fit(works, aspect);
      settle(camera, 0.1);
      const { min, max } = works.bounds;
      const seen = framed(camera, { min: { ...min, y: works.stage.y }, max: { ...max, x: works.carriage.max.x } }, aspect);
      for (const side of ['top', 'right', 'bottom', 'left'] as const) expect(seen[side], `${side} at ${aspect}`).toBeGreaterThan(0);
    }
  });

  it('steps back slowly when the Undercroft opens', () => {
    const camera = create();
    const before = camera.pose.eye.clone();
    camera.fit(openWorks, ASPECT);
    camera.update(0.1);
    const step = camera.pose.eye.distanceTo(before);
    settle(camera, 10);
    const whole = camera.pose.eye.distanceTo(before);
    expect(whole).toBeGreaterThan(5);
    expect(step).toBeLessThan(whole * 0.15);
    expect(framed(camera, openWorks.bounds).bottom).toBeGreaterThan(0);
  });

  it('stays where the player left it when the margins change', () => {
    const camera = create();
    camera.lookAt({ x: 0, y: works.stage.y }, 15);
    settle(camera);
    const before = camera.pose.eye.clone();
    camera.setMargins({ top: 0.1, right: 0, bottom: 0.2, left: 0 });
    settle(camera);
    expect(camera.pose.eye.distanceTo(before)).toBeLessThan(0.1);
  });

  it('brings a place into view without coming nearer', () => {
    const camera = create();
    camera.lookAt({ x: works.strips.min.x, y: works.stage.y }, 12);
    settle(camera);
    camera.bringIntoView({ x: 0, y: works.stage.y });
    settle(camera);
    expect(camera.pose.target.x).toBeGreaterThan(-12);
    expect(camera.pose.target.x).toBeLessThan(0);
    expect(camera.pose.eye.distanceTo(camera.pose.target)).toBeCloseTo(12, 1);
  });

  it('carries on without a jump from where a scripted move ended', () => {
    const camera = create();
    camera.zoom(0.5, { x: 3, y: 12 });
    camera.orbit(20, 10);
    settle(camera);
    const pose = createPose(camera.pose.eye.toArray(), camera.pose.target.toArray());
    camera.takeOver(pose);
    camera.update(0);
    expect(camera.pose.eye.distanceTo(pose.eye)).toBeLessThan(1e-6);
    settle(camera, 1);
    expect(camera.pose.eye.distanceTo(pose.eye)).toBeLessThan(1e-6);
  });
});
