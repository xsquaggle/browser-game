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
