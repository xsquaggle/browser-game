import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LightRig, type Moonlight } from './light-rig.ts';
import { look } from './poster-material.ts';

const MOON: Moonlight = {
  towards: new Vector3(-0.5, 0.65, 0.57),
  foot: new Vector3(-12, 27, -28),
  up: new Vector3(-0.24, 0.97, 0).normalize(),
  along: new Vector3(1, 0, 0),
  pitch: 10,
  width: 5.6,
  height: 15,
  bar: 0.36,
  spray: 0.28,
  tier: 32,
  dark: { min: new Vector3(-36, -1, -25), max: new Vector3(38, 22, 7) },
};

/** What the shader works out for a spot: how many shapes along the row, and how many metres up a shape. */
function onTheWall(spot: Vector3): { across: number; up: number } {
  const across = look.uMoonAcross.value;
  const up = look.uMoonUp.value;
  return {
    across: spot.x * across.x + spot.y * across.y + spot.z * across.z + across.w,
    up: spot.x * up.x + spot.y * up.y + spot.z * up.z + up.w,
  };
}

describe('moonlight through the windows', () => {
  const rig = new LightRig();
  rig.setMoonlight(MOON);
  rig.use(720);

  it('puts the middle of a shape at its foot', () => {
    const { across, up } = onTheWall(MOON.foot);
    expect(across).toBeCloseTo(0.5);
    expect(up).toBeCloseTo(0);
  });

  it('counts shapes along the row and metres up a shape', () => {
    const next = MOON.foot.clone().addScaledVector(MOON.along, MOON.pitch);
    expect(onTheWall(next).across).toBeCloseTo(1.5);
    expect(onTheWall(next).up).toBeCloseTo(0);
    const higher = MOON.foot.clone().addScaledVector(MOON.up, 3);
    expect(onTheWall(higher).across).toBeCloseTo(0.5);
    expect(onTheWall(higher).up).toBeCloseTo(3);
  });

  it('finds the same place in a shape all the way along a ray to the moon', () => {
    const towards = MOON.towards.clone().normalize();
    const start = MOON.foot.clone().addScaledVector(MOON.up, 4).addScaledVector(MOON.along, 1.3);
    for (const distance of [-20, 7, 45]) {
      const spot = start.clone().addScaledVector(towards, distance);
      expect(onTheWall(spot).across).toBeCloseTo(onTheWall(start).across);
      expect(onTheWall(spot).up).toBeCloseTo(onTheWall(start).up);
    }
  });

  it('gives the rows below windows of their own, with the foot of a shape where it was put', () => {
    const lower = { foot: new Vector3(-18.5, 5.6, 7.6), up: new Vector3(0, 1, 0), pitch: 9.12, width: 4.2, height: 14.4, bar: 0.3 };
    const other = new LightRig();
    other.setMoonlight({ ...MOON, lower });
    other.use(720);
    const { x: spray, y: tier, z: firstMain, w: lift } = look.uMoonRows.value;
    expect(spray).toBe(MOON.spray);
    // The far wall keeps its own windows, and the wall nearer to the audience lies in a lower row.
    const farWall = onTheWall(MOON.foot).up;
    const nearWall = onTheWall(lower.foot).up;
    expect(Math.floor((farWall + 2) / tier)).toBeGreaterThanOrEqual(firstMain);
    const row = Math.floor((nearWall + 2) / tier);
    expect(row).toBeLessThan(firstMain);
    // Counted in its own row, the lower shape begins at its foot.
    expect(nearWall - row * tier - lift).toBeCloseTo(0);
    const low = look.uMoonAcrossLow.value;
    const across = (spot: Vector3) => spot.x * low.x + spot.y * low.y + spot.z * low.z + low.w;
    expect(across(lower.foot)).toBeCloseTo(0.5);
    expect(across(lower.foot.clone().add(new Vector3(lower.pitch, 3, 0)))).toBeCloseTo(1.5);
    expect(look.uMoonWindowLow.value.x).toBeCloseTo(lower.width / 2);
    rig.use(720);
  });

  it('takes the moon away again', () => {
    const other = new LightRig();
    other.setMoonlight(MOON);
    other.clearMoonlight();
    other.use(720);
    expect(look.uMoonWindow.value.x).toBeLessThan(0);
    expect(look.uMoonWindowLow.value.x).toBeLessThan(0);
    rig.use(720);
    expect(look.uMoonWindow.value.x).toBeCloseTo(MOON.width / 2);
  });
});

describe('the work lamps', () => {
  const LEVELS = [20, 10, 0];
  const LEFT = -32;
  const LENGTH = 64;
  const rig = new LightRig();

  /** What the shader reads for a spot: the nearest lamp of its row, and that lamp's ball of light. */
  function read(x: number, row: number): { lamp: number[]; pool: number[] } {
    rig.use(720);
    const { data, width } = look.uLamps.value.image as { data: Float32Array; width: number };
    const cell = Math.floor(((x - LEFT) / LENGTH) * width);
    const texel = (line: number): number[] => [...data.subarray((line * width + cell) * 4, (line * width + cell) * 4 + 4)];
    return { lamp: texel(row), pool: texel(row + 4) };
  }
  const pool = { x: 0, y: 2, z: 1, radius: 3 };

  it('gives every run its own row, also one whose lamps shine up', () => {
    rig.setLamps([{ x: 0, y: 25, z: 0, power: 1 }, { x: 0, y: 15, z: 0, power: 1 }, { x: 0, y: 6, z: 0, power: 1, up: true }], LEVELS, LEFT, LENGTH);
    expect(read(0, 0).lamp).toEqual([0, 25, 0, 1]);
    expect(read(0, 1).lamp).toEqual([0, 15, 0, 1]);
    // It is aimed at the run above it, and its power is written as less than nothing.
    expect(read(0, 2).lamp).toEqual([0, 6, 0, -1]);
    expect(read(0, 3).pool[3]).toBeLessThan(0);
  });

  it('opens the ball with the power of its lamp, like an iris', () => {
    const lit = (power: number): number => {
      rig.setLamps([{ x: 1, y: 25, z: 0, power, pool }], LEVELS, LEFT, LENGTH);
      return read(0, 0).pool[3]!;
    };
    expect(lit(1)).toBeCloseTo(3);
    expect(lit(0.5)).toBeCloseTo(1.5);
    expect(lit(1 / 6)).toBeGreaterThan(0);
    expect(lit(1 / 6)).toBeLessThan(0.5);
    // A lamp that is off is not there at all.
    expect(lit(0)).toBeLessThan(-1);
  });

  it('leaves a spot to the lamp whose light reaches furthest over it', () => {
    const full = { x: 1, y: 25, z: 0, power: 1, pool };
    const opening = { x: 5, y: 25, z: 0, power: 1 / 6, pool: { ...pool, x: 4 } };
    rig.setLamps([full, opening], LEVELS, LEFT, LENGTH);
    // The lamp that is fully on keeps all that its ball covers. The other one has only its own middle.
    expect(read(2, 0).pool[0]).toBe(0);
    expect(read(2.9, 0).pool[0]).toBe(0);
    expect(read(4, 0).pool[0]).toBe(4);
  });

  it('keeps the light that calls apart from the lamps, so that it lights its whole bay beside one', () => {
    const beside = { x: -4, y: 25, z: 0, power: 1, pool: { ...pool, x: -4 } };
    rig.setLamps([beside, { x: 0, y: 25, z: 0, power: 1.25, calls: true }], LEVELS, LEFT, LENGTH);
    // Under the calling light the shader still finds the lamp beside it, and adds the calling one.
    expect(read(-1.5, 0).pool[0]).toBe(-4);
    expect(look.uCall.value.toArray()).toEqual([0, 25, 0, 1.25]);
    expect(look.uCallRow.value).toBe(0);
    rig.setLamps([beside, { x: 0, y: 6, z: 0, power: 1.25, calls: true, up: true }], LEVELS, LEFT, LENGTH);
    read(0, 0);
    expect(look.uCall.value.w).toBe(-1.25);
    expect(look.uCallRow.value).toBe(2);
    rig.setLamps([beside], LEVELS, LEFT, LENGTH);
    read(0, 0);
    expect(look.uCallRow.value).toBe(-1);
  });
});
