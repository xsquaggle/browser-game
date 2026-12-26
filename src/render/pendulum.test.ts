import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Pendulum } from './pendulum.ts';

const FRAME = 1 / 60;
const into = new Vector3();
/** How far something is off the plumb line, in radians, and to which side of the train. */
const off = (cap: Pendulum) => Math.atan2(cap.trails(into).x, -into.y);

function swung(cap: Pendulum, seconds: number, anchor: (time: number) => Vector3, push: (time: number) => number = () => 0): number[] {
  return Array.from({ length: Math.round(seconds / FRAME) }, (_, i) => {
    cap.sync(anchor(i * FRAME), FRAME, push(i * FRAME));
    return off(cap);
  });
}

const still = () => new Vector3(3, 5, 0);

describe('something that hangs', () => {
  it('begins straight down, and stays so while nothing moves', () => {
    const cap = new Pendulum(0.3, 0.3);
    expect(Math.max(...swung(cap, 3, still).map(Math.abs))).toBeLessThan(1e-6);
    expect(cap.hangs(into).y).toBeCloseTo(-1);
  });

  it('lags behind what it hangs on, overshoots, and comes to rest', () => {
    const cap = new Pendulum(0.3, 0.3);
    const angles = swung(cap, 8, (time) => new Vector3(4 * Math.min(1, time), 5, 0));
    expect(Math.min(...angles.slice(0, 20))).toBeLessThan(-0.3);
    expect(Math.max(...angles)).toBeGreaterThan(0.2);
    expect(Math.max(...angles.slice(-30).map(Math.abs))).toBeLessThan(0.02);
  });

  it('never flies up over the head, however hard it is pulled about', () => {
    const cap = new Pendulum(0.2, 0.3);
    const angles = swung(cap, 4, (time) => new Vector3(3 * Math.sin(time * 11), 5, 0));
    expect(Math.max(...angles.map(Math.abs))).toBeGreaterThan(0.8);
    expect(Math.max(...angles.map(Math.abs))).toBeLessThan(Math.PI / 2);
  });

  it('swings the same at 30 frames a second as at 120', () => {
    const at = (fps: number) => {
      const cap = new Pendulum(0.85, 0.45);
      for (let i = 0; i <= fps; i++) cap.sync(new Vector3(2 * Math.min(1, i / fps), 5, 0), 1 / fps);
      return off(cap);
    };
    expect(at(30)).toBeCloseTo(at(120), 1);
  });

  it('hangs still after its head was put somewhere else, or after a rest', () => {
    const cap = new Pendulum(0.3, 0.3);
    swung(cap, 0.5, (time) => new Vector3(4 * time, 5, 0));
    cap.sync(new Vector3(60, 5, 0), FRAME);
    expect(off(cap)).toBeCloseTo(0);
    swung(cap, 0.5, (time) => new Vector3(60 + 4 * time, 5, 0));
    cap.rest();
    cap.sync(new Vector3(62, 5, 0), FRAME);
    expect(off(cap)).toBeCloseTo(0);
  });
});
