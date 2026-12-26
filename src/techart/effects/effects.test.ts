import { BoxGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ink } from '../style/ink.ts';
import { fallLasts, fallPose, fallTime } from './falling.ts';
import type { Fall, Landing } from './falling.ts';
import { MOST_COINS, coinLands, coinPose, fareLasts } from './fares.ts';
import { Effects, SPLICE_LASTS } from './index.ts';
import { flakePose } from './snowfall.ts';
import { stitchPose } from './splice.ts';

const geometry = ink(new BoxGeometry(1, 1.6, 0.8).translate(0, 0.8, 0), 'pine');
const from = new Matrix4().makeRotationZ(Math.PI).setPosition(3, 6, 1);
const to = new Matrix4().makeRotationY(0.7).setPosition(3.5, 0, 1);
const fall = (onto: Landing, more: Partial<Fall> = {}): Fall => ({ geometry, from, to, onto, at: 0, seed: 4, ...more });
const read = (matrix: Matrix4) => {
  const place = new Vector3(), turn = new Quaternion(), size = new Vector3();
  matrix.decompose(place, turn, size);
  return { place, turn, size };
};
const drawn = (effects: Effects) => effects.group.children.reduce((sum, mesh) => sum + (mesh.visible ? (mesh as InstancedMesh).count : 0), 0);

describe('falling', () => {
  it('lets go where the thing hung, and ends standing where it landed', () => {
    const out = new Matrix4();
    expect(fallPose(fall('land'), 0, out)).toBe(true);
    expect(read(out).place.distanceTo(new Vector3(3, 6, 1))).toBeLessThan(0.01);
    expect(read(out).turn.angleTo(read(from).turn)).toBeLessThan(0.01);
    expect(fallPose(fall('land'), fallLasts(fall('land')) - 1e-4, out)).toBe(true);
    expect(read(out).place.distanceTo(new Vector3(3.5, 0, 1))).toBeLessThan(0.01);
    expect(read(out).turn.angleTo(read(to).turn)).toBeLessThan(0.01);
    expect(read(out).size.y).toBeGreaterThan(0.95);
  });

  it.each(['land', 'boards', 'net', 'pit'] as const)('never jumps on its way to the %s', (onto) => {
    for (let seed = 0; seed < 12; seed++) {
      const it = fall(onto, { seed }), out = new Matrix4();
      let last = read(from), turned = 0;
      for (let t = 0; fallPose(it, t, out); t += 1 / 120) {
        const now = read(out);
        expect(now.place.distanceTo(last.place)).toBeLessThan(0.2);
        turned = Math.max(turned, now.turn.angleTo(last.turn));
        last = now;
      }
      expect(turned).toBeLessThan(0.25);
    }
  });

  it('goes on turning the way it tipped', () => {
    for (const onto of ['land', 'boards', 'net'] as const) for (let seed = 0; seed < 12; seed++) {
      const it = fall(onto, { seed }), out = new Matrix4();
      let last = 0;
      for (let t = 0.3; t < fallTime(from, to); t += 1 / 60) {
        fallPose(it, t, out);
        const away = read(out).turn.angleTo(read(from).turn);
        expect(away).toBeGreaterThan(last - 0.02);
        last = Math.min(away, 2.4);
      }
    }
  });

  it('is carried along by the boards it lies on', () => {
    const still = new Matrix4(), moved = new Matrix4(), t = fallTime(from, to) + 1;
    fallPose(fall('boards'), t, still);
    fallPose(fall('boards', { drift: 2 }), t, moved);
    expect(read(moved).place.x - read(still).place.x).toBeCloseTo(2);
  });

  it('keeps a fixed number and lets the oldest go first', () => {
    const { falling } = new Effects();
    for (let i = 0; i < 60; i++) falling.add(fall('land', { at: i < 20 ? 0 : 0.1, seed: i }));
    expect(falling.seen(0.05)).toHaveLength(8);
    expect(falling.seen(0.2)).toHaveLength(48);
    expect(falling.seen(60)).toHaveLength(0);
  });
});

describe('fares', () => {
  const fare = { from: new Vector3(0, 2, 5), spread: 2, to: new Vector3(0, 0, 6), coins: 5, at: 0 };

  it('drops every coin into the same place', () => {
    const out = new Matrix4();
    for (let coin = 0; coin < fare.coins; coin++) {
      expect(coinPose(fare, coin, coinLands(coin) - 1e-3, out)).toBe(true);
      expect(read(out).place.distanceTo(fare.to)).toBeLessThan(0.05);
      expect(coinPose(fare, coin, coinLands(coin) + 1e-6, out)).toBe(false);
    }
  });

  it('is over when it says so, and never throws more than it can show', () => {
    const effects = new Effects();
    effects.fares.add({ ...fare, coins: 500 });
    effects.update(coinLands(0) - 0.01);
    expect(drawn(effects)).toBeLessThanOrEqual(MOST_COINS);
    effects.update(fareLasts(500) + 1e-6);
    expect(drawn(effects)).toBe(0);
  });
});

describe('snow', () => {
  it('falls toward the strip, also where the strip hangs', () => {
    const hangs = { place: new Matrix4().makeRotationZ(Math.PI).setPosition(0, 5, 0), amount: 1 };
    const stands = { place: new Matrix4(), amount: 1 };
    const a = new Matrix4(), b = new Matrix4();
    for (let i = 0; i < 20; i++) {
      flakePose(hangs, i, 3, a);
      flakePose(stands, i, 3, b);
      expect(read(a).place.y).toBeLessThanOrEqual(5);
      expect(read(b).place.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('stops when the machine does', () => {
    const effects = new Effects();
    effects.update(3, [{ place: new Matrix4(), amount: 1 }]);
    expect(drawn(effects)).toBeGreaterThan(40);
    effects.update(3.1, [{ place: new Matrix4(), amount: 0 }]);
    expect(drawn(effects)).toBe(0);
  });
});

describe('the splice', () => {
  it('leaves the stitches and nothing else, also in a game that was loaded', () => {
    const played = new Effects(), loaded = new Effects();
    played.splice.close(new Matrix4(), 10);
    loaded.splice.close(new Matrix4(), -Infinity);
    played.update(10.1);
    expect(drawn(played)).toBeGreaterThan(20);
    played.update(10 + SPLICE_LASTS);
    loaded.update(0);
    expect(drawn(played)).toBe(9);
    expect(drawn(loaded)).toBe(9);
    const out = new Matrix4();
    stitchPose(8, Infinity, out);
    expect(read(out).size.y).toBeCloseTo(1);
  });

  it('moves with the strip', () => {
    const effects = new Effects(), place = new Matrix4();
    effects.splice.close(place, -Infinity);
    place.setPosition(7, 0, 0);
    effects.update(0);
    const shown = effects.group.children.find((mesh) => mesh.visible) as InstancedMesh, out = new Matrix4();
    shown.getMatrixAt(0, out);
    expect(read(out).place.x).toBeCloseTo(7);
  });
});
