import { BoxGeometry, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ModelPart } from '../models/types.ts';
import { stateWith } from '../sim/index.ts';
import { baysOf } from './bays.ts';
import { Headroom, ROWS, undersideOf } from './headroom.ts';

const box = (name: string, size: [number, number, number], at: [number, number, number]): ModelPart => ({
  name, geometry: new BoxGeometry(...size), material: 'solid', position: new Vector3(...at),
});
/** Posts beside the strip, a beam high over it, a plate below, and a hammer that moves. */
const PARTS = [
  box('post', [1, 5, 0.4], [0, 2, 3.4]),
  box('beam', [1, 0.4, 7], [-1.5, 4, 0]),
  box('plate', [1, 0.4, 5], [0, -1, 0]),
  box('hammer', [1, 1, 5], [0, 2.5, 0]),
];

describe('what hangs over the strip in a machine', () => {
  const underside = undersideOf(PARTS, (part) => part === 'hammer');

  it('is measured where it can touch the land, and nowhere else', () => {
    // The middle of the machine is cell 8. The beam hangs over cells 4 to 6.
    expect(underside.still[5]).toBeCloseTo(3.8);
    expect(underside.still[8]).toBeGreaterThan(100);
    expect(underside.moving.map(({ part }) => part)).toEqual([3]);
    expect(underside.tool!.height).toBeCloseTo(2);
    expect(Math.abs(underside.tool!.cell - 8)).toBeLessThanOrEqual(1);
  });

  it('is nothing for a machine that leaves the space open', () => {
    expect(undersideOf(PARTS.slice(0, 3), () => false).tool).toBeNull();
  });

  it('follows the tool down, on any run and either way up', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const [strip] = state.strips;
    const headroom = new Headroom();
    const data = headroom.texture.image.data as Float32Array;
    const bays = baysOf(strip!);
    for (const bay of [bays[1]!, bays.find(({ hanging }) => hanging)!]) {
      for (const lowered of [0, 1.2]) {
        const poses = PARTS.map(({ name, position }) => {
          const { x, y, z } = position!;
          return new Matrix4().makeTranslation(x, y - (name === 'hammer' ? lowered : 0), z).premultiply(bay.matrix);
        });
        headroom.begin();
        headroom.add(0, strip!, bay, underside, poses);
        const over = (cells: number) => data[(bay.place + cells) * 4]!;
        expect(over(0), 'under the tool').toBeCloseTo(2 - lowered);
        expect(over(4), 'two metres on').toBeGreaterThan(3);
        expect(data[(bay.place + 3) * 4 + 1], 'metres since the tool').toBeCloseTo(1.5, 0);
        expect(data[(bay.place + 3) * 4 + 2], 'height of the tool at rest').toBeCloseTo(2);
      }
    }
  });

  it('ends at what lies across the strip', () => {
    const [strip] = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }).strips;
    const [, bay] = baysOf(strip!);
    const headroom = new Headroom();
    const data = headroom.texture.image.data as Float32Array;
    headroom.begin();
    headroom.under(0, strip!, bay!, -1.9, 2);
    const over = (cells: number) => data[(bay!.place + cells) * 4]!;
    expect([over(-5), over(-4), over(-3)]).toEqual([2, 2, 2]);
    expect(over(-2)).toBeGreaterThan(2);
    expect(over(0)).toBeGreaterThan(100);
  });

  it('says what a mallet gives a start, on any run, and forgets it on the next frame', () => {
    const [strip] = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] }).strips;
    const headroom = new Headroom();
    const data = headroom.texture.image.data as Float32Array;
    // What the shader makes of it: how far a thing on this slot is lifted along the strip's own up.
    const lifted = (cell: number, slot: number) => (Math.floor(data[cell * 4 + 3]!) === slot ? data[cell * 4 + 3]! % 1 : 0);
    const bays = baysOf(strip!);
    for (const bay of [bays[1]!, bays.find(({ hanging }) => hanging)!]) {
      headroom.begin();
      headroom.start(0, strip!, bay, 77, 0.8, 0.05);
      // Whatever stands on the slot is on its way from the first of these cells to the second.
      expect(lifted(bay.place, 77)).toBeCloseTo(0.05, 3);
      expect(lifted(bay.place + 1, 77)).toBeCloseTo(0.05, 3);
      expect(lifted(bay.place, 76), 'its neighbour').toBe(0);
      expect(data[bay.place * 4], 'the room over it').toBeGreaterThan(100);
      // The mallet is gone, or has come to rest.
      headroom.begin();
      expect(lifted(bay.place, 77)).toBe(0);
    }
  });

  it('goes with a strip that a scene has laid elsewhere', () => {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const [strip] = state.strips;
    const [bay] = baysOf(strip!);
    const poses = PARTS.map(({ position }) => new Matrix4().setPosition(position!).premultiply(bay!.matrix));
    const points = Array.from({ length: 600 }, (_, i) => ({ x: i / 2, y: 0, angle: 0 }));
    const headroom = new Headroom();
    const data = headroom.texture.image.data as Float32Array;
    headroom.begin();
    headroom.add(0, strip!, bay!, underside, poses, { points, start: bay!.place - 20, shift: 300 });
    expect(data[320 * 4]).toBeCloseTo(2);
    expect(data[bay!.place * 4]).toBeGreaterThan(100);
  });

  it('leaves alone what stands beside a narrow tool, and follows it across', () => {
    const narrow = undersideOf([box('star', [0.5, 1, 0.4], [0, 2.5, 0])], () => true);
    expect(narrow.tool).toMatchObject({ height: 1000, narrowHeight: 2 });
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 20, machines: [] });
    const [strip] = state.strips;
    const headroom = new Headroom();
    const data = headroom.texture.image.data as Float32Array;
    const bay = baysOf(strip!)[1]!;
    for (const across of [-2, 0, 1.3]) {
      headroom.begin();
      headroom.add(0, strip!, bay, narrow, [new Matrix4().makeTranslation(0, 1.5, across).premultiply(bay.matrix)]);
      const row = data.length / headroom.texture.image.height;
      const [room, middle, half] = data.subarray(row + bay.place * 4);
      expect(data[bay.place * 4], 'all across the strip').toBeGreaterThan(100);
      expect(room, 'under the tool').toBeCloseTo(1);
      expect(middle).toBeCloseTo(bay.matrix.elements[14]! + across);
      expect(half).toBeCloseTo(0.2);
    }
    expect(headroom.texture.image.height % ROWS).toBe(0);
  });
});
